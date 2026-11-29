package com.hospital.api.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hospital.api.constant.BookingStatus;
import com.hospital.api.constant.Degree;
import com.hospital.api.constant.Gender;
import com.hospital.api.constant.MedicalExamState;
import com.hospital.api.constant.MedicalTestState;
import com.hospital.api.constant.Role;
import com.hospital.api.constant.RoomType;
import com.hospital.api.constant.ScheduleSession;
import com.hospital.api.dto.response.PayOSLinkResponse;
import com.hospital.api.entity.Account;
import com.hospital.api.entity.Booking;
import com.hospital.api.entity.Department;
import com.hospital.api.entity.Doctor;
import com.hospital.api.entity.DoctorSchedule;
import com.hospital.api.entity.MedicalExaminationRecord;
import com.hospital.api.entity.MedicalService;
import com.hospital.api.entity.MedicalTest;
import com.hospital.api.entity.PatientProfile;
import com.hospital.api.entity.Room;
import com.hospital.api.entity.TimeSlot;
import com.hospital.api.entity.Transaction;
import com.hospital.api.repository.AccountRepository;
import com.hospital.api.repository.BookingRepository;
import com.hospital.api.repository.DepartmentRepository;
import com.hospital.api.repository.DoctorRepository;
import com.hospital.api.repository.DoctorScheduleRepository;
import com.hospital.api.repository.MedicalExaminationRecordRepository;
import com.hospital.api.repository.MedicalServiceRepository;
import com.hospital.api.repository.MedicalTestRepository;
import com.hospital.api.repository.PatientProfileRepository;
import com.hospital.api.repository.RoomRepository;
import com.hospital.api.repository.TimeSlotRepository;
import com.hospital.api.repository.TransactionRepository;
import com.hospital.api.security.JwtTokenProvider;
import com.hospital.api.security.UserPrincipal;
import com.hospital.api.service.PayOSService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class PayOSE2EQaIntegrationTest {

    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private ObjectMapper objectMapper;
    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private AccountRepository accountRepository;
    @Autowired
    private DepartmentRepository departmentRepository;
    @Autowired
    private RoomRepository roomRepository;
    @Autowired
    private DoctorRepository doctorRepository;
    @Autowired
    private DoctorScheduleRepository doctorScheduleRepository;
    @Autowired
    private TimeSlotRepository timeSlotRepository;
    @Autowired
    private PatientProfileRepository patientProfileRepository;
    @Autowired
    private BookingRepository bookingRepository;
    @Autowired
    private MedicalExaminationRecordRepository medicalRecordRepository;
    @Autowired
    private MedicalServiceRepository medicalServiceRepository;
    @Autowired
    private MedicalTestRepository medicalTestRepository;
    @Autowired
    private TransactionRepository transactionRepository;

    @MockBean
    private PayOSService payOSService;

    private Account patientAccount;
    private Account otherPatientAccount;
    private String patientJwt;
    private String otherPatientJwt;
    private PatientProfile patientProfile;
    private Doctor doctor;
    private Department department;
    private Booking unpaidExamBooking;

    @BeforeEach
    void setUpFixtures() {
        String suffix = UUID.randomUUID().toString().substring(0, 6).toUpperCase();

        patientAccount = accountRepository.saveAndFlush(Account.builder()
                .fullName("Nguyen Van QA " + suffix)
                .phoneNumber("0988" + String.format("%06d", Math.abs(suffix.hashCode()) % 1000000))
                .email("qa.patient." + suffix.toLowerCase() + "@hospital.local")
                .password("encoded-password")
                .role(Role.ROLE_PATIENT)
                .balance(BigDecimal.ZERO)
                .isActive(true)
                .build());

        otherPatientAccount = accountRepository.saveAndFlush(Account.builder()
                .fullName("Tran Thi Other " + suffix)
                .phoneNumber("0977" + String.format("%06d", Math.abs((suffix + "X").hashCode()) % 1000000))
                .email("qa.other." + suffix.toLowerCase() + "@hospital.local")
                .password("encoded-password")
                .role(Role.ROLE_PATIENT)
                .balance(BigDecimal.ZERO)
                .isActive(true)
                .build());

        Account doctorAccount = accountRepository.saveAndFlush(Account.builder()
                .fullName("BS. Le QA " + suffix)
                .phoneNumber("0966" + String.format("%06d", Math.abs((suffix + "D").hashCode()) % 1000000))
                .email("qa.doctor." + suffix.toLowerCase() + "@hospital.local")
                .password("encoded-password")
                .role(Role.ROLE_DOCTOR)
                .balance(BigDecimal.ZERO)
                .isActive(true)
                .build());

        department = departmentRepository.saveAndFlush(Department.builder()
                .departmentName("Khoa Noi QA " + suffix)
                .description("Khoa kiem thu QA")
                .build());

        Room room = roomRepository.saveAndFlush(Room.builder()
                .roomName("P101-" + suffix)
                .roomType(RoomType.EXAMINATION_ROOM)
                .department(department)
                .capacity(1)
                .build());

        doctor = doctorRepository.saveAndFlush(Doctor.builder()
                .account(doctorAccount)
                .department(department)
                .degree(Degree.THS)
                .consultationFee(new BigDecimal("150000.00"))
                .build());

        DoctorSchedule schedule = doctorScheduleRepository.saveAndFlush(DoctorSchedule.builder()
                .doctor(doctor)
                .room(room)
                .scheduleDate(LocalDate.now())
                .session(ScheduleSession.MORNING)
                .build());

        TimeSlot timeSlot = timeSlotRepository.saveAndFlush(TimeSlot.builder()
                .doctorSchedule(schedule)
                .startTime(LocalTime.of(8, 0))
                .endTime(LocalTime.of(8, 30))
                .maxCapacity(5)
                .currentBookings(1)
                .holdingCount(0)
                .build());

        patientProfile = patientProfileRepository.saveAndFlush(PatientProfile.builder()
                .fullName("Nguyen Be QA " + suffix)
                .phoneNumber(patientAccount.getPhoneNumber())
                .gender(Gender.MALE)
                .dateOfBirth(LocalDate.of(1998, 5, 10))
                .account(patientAccount)
                .isLinked(true)
                .relationship("SELF")
                .build());

        unpaidExamBooking = bookingRepository.saveAndFlush(Booking.builder()
                .bookingCode("BK20261127" + suffix)
                .queueNumber(1)
                .bookingDate(LocalDate.now())
                .price(new BigDecimal("150000.00"))
                .status(BookingStatus.PENDING_PAYMENT)
                .patientProfile(patientProfile)
                .timeSlot(timeSlot)
                .doctor(doctor)
                .isPaid(false)
                .build());

        patientJwt = jwtTokenProvider.generateToken(new UserPrincipal(patientAccount));
        otherPatientJwt = jwtTokenProvider.generateToken(new UserPrincipal(otherPatientAccount));

        lenient().when(payOSService.createPaymentLink(anyLong(), any(BigDecimal.class), anyString(), any(), any(), anyList()))
                .thenAnswer(inv -> {
                    Long orderCode = inv.getArgument(0);
                    BigDecimal amount = inv.getArgument(1);
                    String desc = inv.getArgument(2);
                    return new PayOSLinkResponse(
                            orderCode,
                            "pl-" + orderCode,
                            "https://pay.payos.vn/web/" + orderCode,
                            "00020101021238570010A00000072701270006970422",
                            "PENDING",
                            amount.longValue(),
                            desc,
                            "0123456789",
                            "BENH VIEN TEST",
                            "970422"
                    );
                });
        lenient().when(payOSService.createPaymentLink(anyLong(), any(BigDecimal.class), anyString(), any(), any()))
                .thenAnswer(inv -> {
                    Long orderCode = inv.getArgument(0);
                    BigDecimal amount = inv.getArgument(1);
                    String desc = inv.getArgument(2);
                    return new PayOSLinkResponse(
                            orderCode,
                            "pl-" + orderCode,
                            "https://pay.payos.vn/web/" + orderCode,
                            "00020101021238570010A00000072701270006970422",
                            "PENDING",
                            amount.longValue(),
                            desc,
                            "0123456789",
                            "BENH VIEN TEST",
                            "970422"
                    );
                });
    }

    @Test
    @DisplayName("Patient resumes the active PayOS link and receives server-confirmed paid state")
    void patientPayOSExamFlow_createSyncIdempotencyAndConflict() throws Exception {
        MvcResult pendingRes = mockMvc.perform(get("/api/payment/patient/pending-bills")
                        .header("Authorization", "Bearer " + patientJwt))
                .andExpect(status().isOk())
                .andReturn();
        String pendingBody = pendingRes.getResponse().getContentAsString();
        JsonNode pendingArray = objectMapper.readTree(pendingBody).path("data");
        assertTrue(pendingArray.isArray() && !pendingArray.isEmpty(), "Pending bills empty: " + pendingBody);
        String billId = pendingArray.get(0).path("billId").asText();

        // 1. Create PayOS payment link
        MvcResult createResult = mockMvc.perform(post("/api/payment/patient/payos/create-link")
                        .header("Authorization", "Bearer " + patientJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"billId\":\"" + billId + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.amount").value(150000))
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andReturn();

        JsonNode dataNode = objectMapper.readTree(createResult.getResponse().getContentAsString()).path("data");
        long orderCode = dataNode.path("orderCode").asLong();
        String txnRef = dataNode.path("txnRef").asText();
        assertTrue(orderCode > 0);
        assertFalse(txnRef.isBlank());

        // 2. Reopening the bill resumes the same provider order while its state is unresolved.
        MvcResult resumedResult = mockMvc.perform(post("/api/payment/patient/payos/create-link")
                        .header("Authorization", "Bearer " + patientJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"billId\":\"" + billId + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andReturn();
        assertEquals(orderCode, objectMapper.readTree(resumedResult.getResponse().getContentAsString())
                .path("data").path("orderCode").asLong());

        // 3. PayOS confirms PAID -> sync updates DB once
        when(payOSService.getPaymentLinkInformation(orderCode))
                .thenReturn(new PayOSLinkResponse(
                        orderCode, "pl-" + orderCode, "https://pay.payos.vn/web/" + orderCode,
                        "qr", "PAID", 150000L, "TT", "0123456789", "BENH VIEN TEST", "970422"
                ));

        mockMvc.perform(post("/api/payment/payos/sync/" + orderCode)
                        .header("Authorization", "Bearer " + patientJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SUCCESS"));

        // 4. Repeat sync is idempotent and booking is PAID
        mockMvc.perform(post("/api/payment/payos/sync/" + orderCode)
                        .header("Authorization", "Bearer " + patientJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SUCCESS"));

        Booking refreshedBooking = bookingRepository.findById(unpaidExamBooking.getBookingId()).orElseThrow();
        assertTrue(Boolean.TRUE.equals(refreshedBooking.getIsPaid()));
        assertEquals(BookingStatus.CONFIRMED, refreshedBooking.getStatus());

        List<Transaction> successTxns = transactionRepository.findAllByDescriptionContainingAndStatus(
                unpaidExamBooking.getBookingCode(), "SUCCESS");
        assertEquals(1, successTxns.size());

        // 5. Status check & already-paid bill returns its server-confirmed attempt without creating another link.
        mockMvc.perform(get("/api/payment/status/" + txnRef)
                        .header("Authorization", "Bearer " + patientJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SUCCESS"));

        mockMvc.perform(post("/api/payment/patient/payos/create-link")
                        .header("Authorization", "Bearer " + patientJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"billId\":\"" + billId + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SUCCESS"));
    }

    @Test
    @DisplayName("Provider-confirmed cancellation enables retry while undocumented states stay pending")
    void payOSConfirmedCancellationAllowsRetryButUnknownStateDoesNot() throws Exception {
        MvcResult pendingRes = mockMvc.perform(get("/api/payment/patient/pending-bills")
                        .header("Authorization", "Bearer " + patientJwt))
                .andExpect(status().isOk())
                .andReturn();
        String billId = objectMapper.readTree(pendingRes.getResponse().getContentAsString())
                .path("data").get(0).path("billId").asText();

        MvcResult createResult = mockMvc.perform(post("/api/payment/patient/payos/create-link")
                        .header("Authorization", "Bearer " + patientJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"billId\":\"" + billId + "\"}"))
                .andExpect(status().isOk())
                .andReturn();

        long orderCode = objectMapper.readTree(createResult.getResponse().getContentAsString())
                .path("data").path("orderCode").asLong();

        // TC02: Provider reports CANCELLED
        when(payOSService.getPaymentLinkInformation(orderCode))
                .thenReturn(new PayOSLinkResponse(
                        orderCode, "pl-" + orderCode, "url", "qr", "CANCELLED",
                        150000L, "TT", "0123456789", "BENH VIEN TEST", "970422"
                ));

        mockMvc.perform(post("/api/payment/payos/sync/" + orderCode)
                        .header("Authorization", "Bearer " + patientJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("CANCELLED"));

        // Retry is allowed only after the server confirms the old provider link is terminal.
        MvcResult retryResult = mockMvc.perform(post("/api/payment/patient/payos/create-link")
                        .header("Authorization", "Bearer " + patientJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"billId\":\"" + billId + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andReturn();
        long retryOrderCode = objectMapper.readTree(retryResult.getResponse().getContentAsString())
                .path("data").path("orderCode").asLong();
        assertNotEquals(orderCode, retryOrderCode);

        // EXPIRED is not in the verified PayOS status contract; it remains pending and cannot unlock retry.
        when(payOSService.getPaymentLinkInformation(retryOrderCode))
                .thenReturn(new PayOSLinkResponse(
                        retryOrderCode, "pl-" + retryOrderCode, "url", "qr", "EXPIRED",
                        150000L, "TT", "0123456789", "BENH VIEN TEST", "970422"
                ));

        mockMvc.perform(post("/api/payment/payos/sync/" + retryOrderCode)
                        .header("Authorization", "Bearer " + patientJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING"));

        MvcResult stillPendingResult = mockMvc.perform(post("/api/payment/patient/payos/create-link")
                        .header("Authorization", "Bearer " + patientJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"billId\":\"" + billId + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andReturn();
        assertEquals(retryOrderCode, objectMapper.readTree(stillPendingResult.getResponse().getContentAsString())
                .path("data").path("orderCode").asLong());
    }

    @Test
    @DisplayName("BUG-03 Proof: Paying BILL-TEST via PayOS marks Transaction SUCCESS but leaves MedicalTest.isPaid false")
    void payOSTestBillSync_leavesMedicalTestUnpaid() throws Exception {
        unpaidExamBooking.setIsPaid(true);
        unpaidExamBooking.setStatus(BookingStatus.CONFIRMED);
        bookingRepository.saveAndFlush(unpaidExamBooking);

        MedicalExaminationRecord record = medicalRecordRepository.saveAndFlush(MedicalExaminationRecord.builder()
                .booking(unpaidExamBooking)
                .doctor(doctor)
                .patientProfile(patientProfile)
                .state(MedicalExamState.IN_TESTING)
                .build());

        MedicalService labService = medicalServiceRepository.saveAndFlush(MedicalService.builder()
                .serviceName("Xet nghiem mau QA")
                .price(new BigDecimal("250000.00"))
                .department(department)
                .build());

        MedicalTest test = medicalTestRepository.saveAndFlush(MedicalTest.builder()
                .testCode("LABQA-" + unpaidExamBooking.getBookingCode())
                .medicalRecord(record)
                .medicalService(labService)
                .price(new BigDecimal("250000.00"))
                .isPaid(false)
                .state(MedicalTestState.WAITING)
                .build());
        record.getMedicalTests().add(test);
        medicalRecordRepository.saveAndFlush(record);

        MvcResult pendingRes = mockMvc.perform(get("/api/payment/patient/pending-bills")
                        .header("Authorization", "Bearer " + patientJwt))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode pendingArray = objectMapper.readTree(pendingRes.getResponse().getContentAsString()).path("data");
        assertTrue(pendingArray.isArray() && !pendingArray.isEmpty(),
                "Expected test pending bill, got: " + pendingRes.getResponse().getContentAsString());
        String testBillId = pendingArray.get(0).path("billId").asText();

        MvcResult createResult = mockMvc.perform(post("/api/payment/patient/payos/create-link")
                        .header("Authorization", "Bearer " + patientJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"billId\":\"" + testBillId + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.amount").value(250000))
                .andReturn();

        long orderCode = objectMapper.readTree(createResult.getResponse().getContentAsString())
                .path("data").path("orderCode").asLong();

        when(payOSService.getPaymentLinkInformation(orderCode))
                .thenReturn(new PayOSLinkResponse(
                        orderCode, "pl-" + orderCode, "url", "qr", "PAID",
                        250000L, "TT", "0123456789", "BENH VIEN TEST", "970422"
                ));

        mockMvc.perform(post("/api/payment/payos/sync/" + orderCode)
                        .header("Authorization", "Bearer " + patientJwt))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("SUCCESS"));

        MedicalTest afterPay = medicalTestRepository.findById(test.getMedicalTestId()).orElseThrow();
        assertFalse(Boolean.TRUE.equals(afterPay.getIsPaid()),
                "Documents BUG-03: MedicalTest.isPaid remains false after PayOS TEST bill payment");
    }

    @Test
    @DisplayName("Security/IDOR: Rejects unauthenticated create-link and cross-account bill/status access")
    void patientOwnershipAndAuthGuard_blocksCrossAccountAccess() throws Exception {
        MvcResult pendingRes = mockMvc.perform(get("/api/payment/patient/pending-bills")
                        .header("Authorization", "Bearer " + patientJwt))
                .andExpect(status().isOk())
                .andReturn();
        String billId = objectMapper.readTree(pendingRes.getResponse().getContentAsString())
                .path("data").get(0).path("billId").asText();

        // 1. Unauthenticated -> 401
        mockMvc.perform(post("/api/payment/patient/payos/create-link")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"billId\":\"" + billId + "\"}"))
                .andExpect(status().isUnauthorized());

        // 2. Patient B tries to pay Patient A's bill -> 403
        mockMvc.perform(post("/api/payment/patient/payos/create-link")
                        .header("Authorization", "Bearer " + otherPatientJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"billId\":\"" + billId + "\"}"))
                .andExpect(status().isForbidden());

        // 3. Patient A creates link, Patient B tries to query status -> 403
        MvcResult createResult = mockMvc.perform(post("/api/payment/patient/payos/create-link")
                        .header("Authorization", "Bearer " + patientJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"billId\":\"" + billId + "\"}"))
                .andExpect(status().isOk())
                .andReturn();

        String txnRef = objectMapper.readTree(createResult.getResponse().getContentAsString())
                .path("data").path("txnRef").asText();

        mockMvc.perform(get("/api/payment/status/" + txnRef)
                        .header("Authorization", "Bearer " + otherPatientJwt))
                .andExpect(status().isForbidden());
    }
}
