package com.hospital.api.entity;

import com.hospital.api.common.BaseEntity;
import com.hospital.api.constant.PaymentMethod;
import com.hospital.api.constant.TransactionType;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "transactions", indexes = {
        @Index(name = "idx_txn_account", columnList = "account_id"),
        @Index(name = "idx_txn_vnpay_ref", columnList = "vnpay_txn_ref"),
        @Index(name = "idx_txn_order_code", columnList = "order_code", unique = true)
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Transaction extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "transaction_id")
    private UUID transactionId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id", nullable = true)
    private Account account;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "booking_id", nullable = true)
    private Booking booking;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "medical_test_id", nullable = true)
    private MedicalTest medicalTest;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "prescription_id", nullable = true)
    private Prescription prescription;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "admission_id", nullable = true)
    private HospitalAdmission hospitalAdmission;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "discharge_id", nullable = true)
    private Discharge discharge;


    @Column(name = "amount", precision = 12, scale = 2, nullable = false)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(name = "transaction_type", nullable = false, length = 30)
    private TransactionType transactionType;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_method", nullable = false, length = 30)
    private PaymentMethod paymentMethod;

    @Column(name = "status", nullable = false, length = 20)
    @Builder.Default
    private String status = "PENDING"; // PENDING, SUCCESS, FAILED

    @Column(name = "vnpay_txn_ref", length = 50)
    private String vnpayTxnRef; // Mã tham chiếu VNPay

    @Column(name = "order_code", unique = true)
    private Long orderCode; // Mã đơn hàng số cho PayOS / Open Banking

    @Column(name = "is_verified", nullable = false)
    @Builder.Default
    private Boolean isVerified = false; // Đánh dấu đã xác thực chữ ký Webhook hợp lệ

    @Column(name = "webhook_reference", length = 100)
    private String webhookReference; // Mã tham chiếu giao dịch ngân hàng / PayOS

    @Column(name = "bill_reference", length = 120)
    private String billReference; // Canonical patient bill ID; legacy rows stay null and are not inferred

    @Column(name = "payos_checkout_url", columnDefinition = "TEXT")
    private String payosCheckoutUrl;

    @Column(name = "payos_qr_code", columnDefinition = "TEXT")
    private String payosQrCode;

    @Column(name = "payos_bank_bin", length = 20)
    private String payosBankBin;

    @Column(name = "payos_account_number", length = 40)
    private String payosAccountNumber;

    @Column(name = "payos_account_name", length = 150)
    private String payosAccountName;

    @Column(name = "manual_reconciliation_required", nullable = false, columnDefinition = "boolean default false")
    @Builder.Default
    private Boolean manualReconciliationRequired = false;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;
}

