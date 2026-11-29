package com.hospital.api.service;

import com.hospital.api.config.PayOSConfig;
import com.hospital.api.config.VNPayConfig;
import com.hospital.api.constant.BookingStatus;
import com.hospital.api.constant.PaymentMethod;
import com.hospital.api.constant.Role;
import com.hospital.api.constant.TransactionType;
import com.hospital.api.dto.response.CashierBillItemDto;
import com.hospital.api.dto.response.PatientPendingBillResponse;
import com.hospital.api.dto.response.PayOSLinkResponse;
import com.hospital.api.dto.response.PaymentGatewayResponse;
import com.hospital.api.entity.Account;
import com.hospital.api.entity.Booking;
import com.hospital.api.entity.PatientProfile;
import com.hospital.api.entity.Transaction;
import com.hospital.api.exception.AppException;
import com.hospital.api.repository.AccountRepository;
import com.hospital.api.repository.BookingRepository;
import com.hospital.api.repository.DischargeRepository;
import com.hospital.api.repository.MedicalExaminationRecordRepository;
import com.hospital.api.repository.MedicalTestRepository;
import com.hospital.api.repository.PrescriptionRepository;
import com.hospital.api.repository.TransactionRepository;
import com.hospital.api.security.UserPrincipal;
import com.hospital.api.service.impl.BookingReceptionTransition;
import com.hospital.api.service.impl.PaymentServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PatientPaymentAuthorizationTest {

    private static final String BOOKING_CODE = "BK20261107AUTH01";
    private static final String BILL_ID_EXAM = "BILL-" + BOOKING_CODE + "-EXAM";
    private static final String BILL_ID_TEST = "BILL-" + BOOKING_CODE + "-TEST";

    @Mock
    private TransactionRepository transactionRepository;
    @Mock
    private AccountRepository accountRepository;
    @Mock
    private BookingRepository bookingRepository;
    @Mock
    private MedicalExaminationRecordRepository recordRepository;
    @Mock
    private MedicalTestRepository testRepository;
    @Mock
    private PrescriptionRepository prescriptionRepository;
    @Mock
    private DischargeRepository dischargeRepository;
    @Mock
    private PayOSService payOSService;
    @Mock
    private CashierService cashierService;
    @Mock
    private BookingReceptionTransition reception;

    private PaymentServiceImpl paymentService;
    private UUID ownerAccountId;
    private UUID foreignAccountId;
    private Account ownerAccount;
    private Account foreignAccount;
    private Booking ownedBooking;

    @BeforeEach
    void setUp() {
        VNPayConfig vnpConfig = new VNPayConfig();
        vnpConfig.secretKey = "test-vnp-secret";
        PayOSConfig payOSConfig = new PayOSConfig();
        payOSConfig.checksumKey = "test-payos-checksum";
        payOSConfig.bankName = "MBBank";
        payOSConfig.bankBin = "970422";
        payOSConfig.bankAccount = "0123456789";
        payOSConfig.accountHolder = "BENH VIEN TNT";

        paymentService = new PaymentServiceImpl(
                vnpConfig,
                payOSConfig,
                payOSService,
                transactionRepository,
                accountRepository,
                bookingRepository,
                recordRepository,
                testRepository,
                prescriptionRepository,
                dischargeRepository,
                reception,
                cashierService
        );

        ownerAccountId = UUID.randomUUID();
        ownerAccount = Account.builder()
                .userId(ownerAccountId)
                .phoneNumber("0901112222")
                .fullName("Bệnh Nhân Chủ Sở Hữu")
                .role(Role.ROLE_PATIENT)
                .isActive(true)
                .build();

        foreignAccountId = UUID.randomUUID();
        foreignAccount = Account.builder()
                .userId(foreignAccountId)
                .phoneNumber("0909998888")
                .fullName("Bệnh Nhân Khác")
                .role(Role.ROLE_PATIENT)
                .isActive(true)
                .build();

        PatientProfile ownerProfile = PatientProfile.builder()
                .patientProfileId(UUID.randomUUID())
                .account(ownerAccount)
                .fullName("Bệnh Nhân Chủ Sở Hữu")
                .phoneNumber("0901112222")
                .build();

        ownedBooking = Booking.builder()
                .bookingId(UUID.randomUUID())
                .bookingCode(BOOKING_CODE)
                .patientProfile(ownerProfile)
                .price(new BigDecimal("120000"))
                .status(BookingStatus.PENDING_PAYMENT)
                .isPaid(false)
                .build();

        lenient().when(accountRepository.findById(ownerAccountId)).thenReturn(Optional.of(ownerAccount));
        lenient().when(accountRepository.findById(foreignAccountId)).thenReturn(Optional.of(foreignAccount));
        lenient().when(bookingRepository.findByBookingCodeForUpdate(BOOKING_CODE)).thenReturn(Optional.of(ownedBooking));
        lenient().when(bookingRepository.findByBookingCode(BOOKING_CODE)).thenReturn(Optional.of(ownedBooking));
        lenient().when(transactionRepository.save(any(Transaction.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void patientPaymentLinkRequiresOwnedPendingBillAndServerAmount() {
        BigDecimal serverTestBalance = new BigDecimal("250000");
        PatientPendingBillResponse reconciledTestBill = new PatientPendingBillResponse(
                BILL_ID_TEST,
                BOOKING_CODE,
                ownedBooking.getBookingId(),
                "TEST",
                List.of(new CashierBillItemDto("TEST-1", "Xét nghiệm máu", 1, serverTestBalance, serverTestBalance, "TEST")),
                serverTestBalance,
                "RECONCILED",
                "UNPAID",
                LocalDateTime.now()
        );
        when(cashierService.getPatientPendingBills(ownerAccountId)).thenReturn(List.of(reconciledTestBill));
        when(payOSService.createPaymentLink(anyLong(), eq(serverTestBalance), anyString(), anyString(), anyString(), anyList()))
                .thenAnswer(invocation -> new PayOSLinkResponse(
                        invocation.getArgument(0), "link-id", "https://pay.payos.vn/web/active", "00020101...",
                        "PENDING", ((BigDecimal) invocation.getArgument(1)).longValue(), "TT", "0123456789",
                        "BENH VIEN TNT", "970422"));

        PaymentGatewayResponse response = paymentService.createPatientPayOSPaymentLink(ownerAccountId, BILL_ID_TEST);

        assertEquals(0, serverTestBalance.compareTo(response.amount()));
        assertEquals(TransactionType.PAY_MEDICAL_TEST, response.transactionType());
        assertEquals("https://pay.payos.vn/web/active", response.paymentUrl());
        assertEquals("PENDING", response.status());

        ArgumentCaptor<Transaction> savedTxn = ArgumentCaptor.forClass(Transaction.class);
        verify(transactionRepository, org.mockito.Mockito.times(2)).save(savedTxn.capture());
        Transaction storedAttempt = savedTxn.getAllValues().get(1);
        assertEquals(0, serverTestBalance.compareTo(storedAttempt.getAmount()));
        assertEquals(TransactionType.PAY_MEDICAL_TEST, storedAttempt.getTransactionType());
        assertEquals(ownerAccountId, storedAttempt.getAccount().getUserId());
        assertEquals(BILL_ID_TEST, storedAttempt.getBillReference());
        assertEquals("https://pay.payos.vn/web/active", storedAttempt.getPayosCheckoutUrl());
        assertEquals("00020101...", storedAttempt.getPayosQrCode());
        assertTrue(storedAttempt.getDescription().contains(BILL_ID_TEST));
    }

    @Test
    void patientCannotPayAnotherAccountsBill() {
        AppException billLinkEx = assertThrows(
                AppException.class,
                () -> paymentService.createPatientPayOSPaymentLink(foreignAccountId, BILL_ID_EXAM)
        );
        assertEquals(HttpStatus.FORBIDDEN, billLinkEx.getStatus());

        AppException directLinkEx = assertThrows(
                AppException.class,
                () -> paymentService.createPayOSPaymentLink(
                        foreignAccountId,
                        new BigDecimal("120000"),
                        TransactionType.PAY_BOOKING,
                        "BILL-" + BOOKING_CODE + "-EXAM"
                )
        );
        assertEquals(HttpStatus.FORBIDDEN, directLinkEx.getStatus());
        verify(transactionRepository, never()).save(any());
    }

    @Test
    void patientPaidBillReturnsTheExistingServerConfirmedAttempt() {
        Transaction existingSuccess = Transaction.builder()
                .transactionId(UUID.randomUUID())
                .account(ownerAccount)
                .amount(new BigDecimal("120000"))
                .transactionType(TransactionType.PAY_BOOKING)
                .paymentMethod(PaymentMethod.VIETQR)
                .status("SUCCESS")
                .vnpayTxnRef("TNT777")
                .orderCode(777L)
                .billReference(BILL_ID_EXAM)
                .description("Thanh toán PayOS: " + BILL_ID_EXAM)
                .build();
        when(transactionRepository.findFirstByBillReferenceAndStatusOrderByCreatedAtDesc(BILL_ID_EXAM, "SUCCESS"))
                .thenReturn(Optional.of(existingSuccess));

        PaymentGatewayResponse response = paymentService.createPatientPayOSPaymentLink(ownerAccountId, BILL_ID_EXAM);
        assertEquals("SUCCESS", response.status());
        assertEquals(777L, response.orderCode());
        verify(payOSService, never()).createPaymentLink(anyLong(), any(), anyString(), anyString(), anyString(), anyList());
        verify(transactionRepository, never()).save(any(Transaction.class));
    }

    @Test
    void patientReusesProviderConfirmedActiveLinkAfterAppRelaunch() {
        PatientPendingBillResponse bill = patientBill(BILL_ID_EXAM, "EXAM", new BigDecimal("120000"));
        when(cashierService.getPatientPendingBills(ownerAccountId)).thenReturn(List.of(bill));
        Transaction existingPending = Transaction.builder()
                .transactionId(UUID.randomUUID())
                .account(ownerAccount)
                .amount(new BigDecimal("120000"))
                .transactionType(TransactionType.PAY_BOOKING)
                .paymentMethod(PaymentMethod.VIETQR)
                .status("PENDING")
                .vnpayTxnRef("TNT777")
                .orderCode(777L)
                .billReference(BILL_ID_EXAM)
                .payosCheckoutUrl("https://pay.payos.vn/web/saved-link")
                .payosQrCode("saved-qr")
                .payosBankBin("970422")
                .payosAccountNumber("0123456789")
                .payosAccountName("BENH VIEN TNT")
                .description("Thanh toán PayOS: " + BILL_ID_EXAM)
                .build();
        when(transactionRepository.findFirstByBillReferenceAndStatusOrderByCreatedAtDesc(BILL_ID_EXAM, "SUCCESS"))
                .thenReturn(Optional.empty());
        when(transactionRepository.findFirstByBillReferenceAndStatusOrderByCreatedAtDesc(BILL_ID_EXAM, "PENDING"))
                .thenReturn(Optional.of(existingPending));
        when(transactionRepository.findByOrderCodeForUpdate(777L)).thenReturn(Optional.of(existingPending));
        when(payOSService.getPaymentLinkInformation(777L)).thenReturn(new PayOSLinkResponse(
                777L, "link-id", null, null, "PENDING", 120000L, null, null, null, null));

        PaymentGatewayResponse response = paymentService.createPatientPayOSPaymentLink(ownerAccountId, BILL_ID_EXAM);

        assertEquals("PENDING", response.status());
        assertEquals(777L, response.orderCode());
        assertEquals("https://pay.payos.vn/web/saved-link", response.paymentUrl());
        assertEquals("saved-qr", response.qrCode());
        verify(payOSService, never()).createPaymentLink(anyLong(), any(), anyString(), anyString(), anyString(), anyList());
        verify(transactionRepository, never()).save(any(Transaction.class));
    }

    @Test
    void patientCanRetryOnlyAfterProviderConfirmsPreviousAttemptCancelled() {
        PatientPendingBillResponse bill = patientBill(BILL_ID_EXAM, "EXAM", new BigDecimal("120000"));
        when(cashierService.getPatientPendingBills(ownerAccountId)).thenReturn(List.of(bill));
        Transaction existingPending = Transaction.builder()
                .transactionId(UUID.randomUUID())
                .account(ownerAccount)
                .amount(new BigDecimal("120000"))
                .transactionType(TransactionType.PAY_BOOKING)
                .paymentMethod(PaymentMethod.VIETQR)
                .status("PENDING")
                .vnpayTxnRef("TNT777")
                .orderCode(777L)
                .billReference(BILL_ID_EXAM)
                .payosCheckoutUrl("https://pay.payos.vn/web/old-link")
                .description("Thanh toán PayOS: " + BILL_ID_EXAM)
                .build();
        when(transactionRepository.findFirstByBillReferenceAndStatusOrderByCreatedAtDesc(BILL_ID_EXAM, "SUCCESS"))
                .thenReturn(Optional.empty());
        when(transactionRepository.findFirstByBillReferenceAndStatusOrderByCreatedAtDesc(BILL_ID_EXAM, "PENDING"))
                .thenReturn(Optional.of(existingPending));
        when(transactionRepository.findByOrderCodeForUpdate(777L)).thenReturn(Optional.of(existingPending));
        when(payOSService.getPaymentLinkInformation(777L)).thenReturn(new PayOSLinkResponse(
                777L, "old-link", null, null, "CANCELLED", 120000L, null, null, null, null));
        when(payOSService.createPaymentLink(anyLong(), eq(new BigDecimal("120000")), anyString(), anyString(), anyString(), anyList()))
                .thenAnswer(invocation -> new PayOSLinkResponse(
                        invocation.getArgument(0), "new-link", "https://pay.payos.vn/web/new-link", "new-qr",
                        "PENDING", ((BigDecimal) invocation.getArgument(1)).longValue(), "TT", "0123456789",
                        "BENH VIEN TNT", "970422"));

        PaymentGatewayResponse response = paymentService.createPatientPayOSPaymentLink(ownerAccountId, BILL_ID_EXAM);

        assertEquals("CANCELLED", existingPending.getStatus());
        assertEquals("PENDING", response.status());
        assertNotEquals(777L, response.orderCode());
        assertEquals("https://pay.payos.vn/web/new-link", response.paymentUrl());
        verify(payOSService).createPaymentLink(anyLong(), eq(new BigDecimal("120000")), anyString(), anyString(), anyString(), anyList());
    }

    @Test
    void legacyUnstructuredPendingBillAttemptBlocksNewLinkWithoutGuessing() {
        Transaction legacyPending = Transaction.builder()
                .transactionId(UUID.randomUUID())
                .account(ownerAccount)
                .amount(new BigDecimal("120000"))
                .transactionType(TransactionType.PAY_BOOKING)
                .paymentMethod(PaymentMethod.VIETQR)
                .status("PENDING")
                .description("Thanh toán PayOS: " + BILL_ID_EXAM)
                .build();
        when(transactionRepository.findAllByDescriptionAndStatusOrderByCreatedAtDesc(
                "Thanh toán PayOS: " + BILL_ID_EXAM, "PENDING"))
                .thenReturn(List.of(legacyPending));

        AppException exception = assertThrows(
                AppException.class,
                () -> paymentService.createPatientPayOSPaymentLink(ownerAccountId, BILL_ID_EXAM)
        );

        assertEquals(HttpStatus.CONFLICT, exception.getStatus());
        verify(payOSService, never()).createPaymentLink(anyLong(), any(), anyString(), anyString(), anyString(), anyList());
        verify(transactionRepository, never()).save(any(Transaction.class));
    }

    private PatientPendingBillResponse patientBill(String billId, String category, BigDecimal amount) {
        return new PatientPendingBillResponse(
                billId,
                BOOKING_CODE,
                ownedBooking.getBookingId(),
                category,
                List.of(new CashierBillItemDto(category + "-1", category, 1, amount, amount, category)),
                amount,
                "RECONCILED",
                "UNPAID",
                LocalDateTime.now()
        );
    }

    @Test
    void patientUnreconciledBillCheckoutFailsClosed() {
        PatientPendingBillResponse unreconciledBill = new PatientPendingBillResponse(
                BILL_ID_TEST,
                BOOKING_CODE,
                ownedBooking.getBookingId(),
                "TEST",
                List.of(new CashierBillItemDto("TEST-1", "Xét nghiệm máu", 1, new BigDecimal("250000"), new BigDecimal("250000"), "TEST")),
                null,
                "UNRECONCILED",
                "UNRECONCILED",
                LocalDateTime.now()
        );
        when(cashierService.getPatientPendingBills(ownerAccountId)).thenReturn(List.of(unreconciledBill));

        AppException ex = assertThrows(
                AppException.class,
                () -> paymentService.createPatientPayOSPaymentLink(ownerAccountId, BILL_ID_TEST)
        );
        assertEquals(HttpStatus.CONFLICT, ex.getStatus());
        verify(transactionRepository, never()).save(any());
        verify(payOSService, never()).createPaymentLink(anyLong(), any(), anyString(), anyString(), anyString(), anyList());
    }

    @Test
    void patientStatusAndSyncRequireOwningAccount() {
        Transaction ownedTxn = Transaction.builder()
                .transactionId(UUID.randomUUID())
                .account(ownerAccount)
                .amount(new BigDecimal("120000"))
                .transactionType(TransactionType.PAY_BOOKING)
                .paymentMethod(PaymentMethod.VIETQR)
                .status("PENDING")
                .vnpayTxnRef("TNT777")
                .orderCode(777L)
                .description("Thanh toán PayOS: " + BILL_ID_EXAM)
                .build();
        when(transactionRepository.findByVnpayTxnRef("TNT777")).thenReturn(Optional.of(ownedTxn));
        when(transactionRepository.findByOrderCode(777L)).thenReturn(Optional.of(ownedTxn));

        AppException foreignStatusEx = assertThrows(
                AppException.class,
                () -> paymentService.checkTransactionStatus("TNT777", foreignAccountId, false)
        );
        assertEquals(HttpStatus.FORBIDDEN, foreignStatusEx.getStatus());

        UserPrincipal foreignPrincipal = new UserPrincipal(foreignAccount);
        AppException foreignSyncEx = assertThrows(
                AppException.class,
                () -> paymentService.syncPayOSPayment(777L, foreignPrincipal)
        );
        assertEquals(HttpStatus.FORBIDDEN, foreignSyncEx.getStatus());

        assertEquals("PENDING", paymentService.checkTransactionStatus("TNT777", ownerAccountId, false).status());
    }
}

