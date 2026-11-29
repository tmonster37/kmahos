package com.hospital.api.controller;

import com.hospital.api.constant.OtpPurpose;
import com.hospital.api.constant.Role;
import com.hospital.api.entity.Account;
import com.hospital.api.exception.GlobalExceptionHandler;
import com.hospital.api.repository.AccountRepository;
import com.hospital.api.security.JwtTokenProvider;
import com.hospital.api.service.GoogleTokenVerifierService;
import com.hospital.api.service.GoogleTokenVerifierService.GoogleUserInfo;
import com.hospital.api.service.OtpService;
import com.hospital.api.service.impl.AuthServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.Optional;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@ExtendWith(MockitoExtension.class)
class GoogleAuthControllerTest {

    @Mock
    private AccountRepository accountRepository;

    @Mock
    private AuthenticationManager authenticationManager;

    @Mock
    private GoogleTokenVerifierService googleTokenVerifierService;

    @Mock
    private OtpService otpService;

    private JwtTokenProvider jwtTokenProvider;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
        jwtTokenProvider = new JwtTokenProvider(
                "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970",
                86400000L
        );
        AuthServiceImpl authService = new AuthServiceImpl(
                accountRepository,
                passwordEncoder,
                authenticationManager,
                jwtTokenProvider,
                googleTokenVerifierService,
                otpService
        );
        MockEnvironment env = new MockEnvironment();
        env.setActiveProfiles("dev");
        AuthController controller = new AuthController(authService, accountRepository, otpService, env);

        mockMvc = MockMvcBuilders.standaloneSetup(controller)
                .setControllerAdvice(new GlobalExceptionHandler())
                .build();
    }

    @Test
    @DisplayName("New Google patient is registered with ROLE_PATIENT and issued a valid JWT with email subject")
    void googleLogin_newPatient_registersAndIssuesJwt() throws Exception {
        when(googleTokenVerifierService.verify("valid-google-token"))
                .thenReturn(new GoogleUserInfo("sub-new-001", "new.patient@gmail.com", "Bệnh Nhân Mới", "https://pic", true));
        when(accountRepository.findByGoogleSub("sub-new-001")).thenReturn(Optional.empty());
        when(accountRepository.findByEmail("new.patient@gmail.com")).thenReturn(Optional.empty());
        when(accountRepository.save(any(Account.class))).thenAnswer(inv -> {
            Account saved = inv.getArgument(0);
            saved.setUserId(UUID.randomUUID());
            return saved;
        });

        mockMvc.perform(post("/api/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "idToken": "valid-google-token"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.role").value("ROLE_PATIENT"))
                .andExpect(jsonPath("$.data.fullName").value("Bệnh Nhân Mới"))
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty())
                .andExpect(header().string("Set-Cookie", containsString("access_token=")));

        ArgumentCaptor<Account> captor = ArgumentCaptor.forClass(Account.class);
        verify(accountRepository).save(captor.capture());
        assertEquals(Role.ROLE_PATIENT, captor.getValue().getRole());
        assertEquals("sub-new-001", captor.getValue().getGoogleSub());
        assertNull(captor.getValue().getPhoneNumber());
    }

    @Test
    @DisplayName("Existing Google-linked patient logs in immediately without OTP")
    void googleLogin_existingLinkedPatient_logsIn() throws Exception {
        Account existing = Account.builder()
                .userId(UUID.randomUUID())
                .fullName("Bệnh Nhân Cũ")
                .email("linked@gmail.com")
                .phoneNumber("0901234567")
                .googleSub("sub-linked-001")
                .role(Role.ROLE_PATIENT)
                .isActive(true)
                .build();

        when(googleTokenVerifierService.verify("linked-google-token"))
                .thenReturn(new GoogleUserInfo("sub-linked-001", "linked@gmail.com", "Bệnh Nhân Cũ", null, true));
        when(accountRepository.findByGoogleSub("sub-linked-001")).thenReturn(Optional.of(existing));

        mockMvc.perform(post("/api/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "idToken": "linked-google-token"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.role").value("ROLE_PATIENT"))
                .andExpect(jsonPath("$.data.phoneNumber").value("0901234567"));

        verify(otpService, never()).sendEmailOtp(any(), any());
    }

    @Test
    @DisplayName("Existing unlinked email triggers 428 NEEDS_LINK_CONFIRM and succeeds once valid OTP is supplied")
    void googleLogin_existingUnlinkedEmail_requiresOtpAndLinks() throws Exception {
        Account existing = Account.builder()
                .userId(UUID.randomUUID())
                .fullName("Nguyễn Văn Tồn Tại")
                .email("existing@gmail.com")
                .phoneNumber("0987654321")
                .role(Role.ROLE_PATIENT)
                .isActive(true)
                .build();

        when(googleTokenVerifierService.verify("link-token"))
                .thenReturn(new GoogleUserInfo("sub-link-999", "existing@gmail.com", "Google Name", "https://avatar", true));
        when(accountRepository.findByGoogleSub("sub-link-999")).thenReturn(Optional.empty());
        when(accountRepository.findByEmail("existing@gmail.com")).thenReturn(Optional.of(existing));

        // Step 1: Without OTP -> 428 Precondition Required + Email OTP dispatched
        mockMvc.perform(post("/api/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "idToken": "link-token"
                                }
                                """))
                .andExpect(status().isPreconditionRequired())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message", containsString("NEEDS_LINK_CONFIRM")));

        verify(otpService).sendEmailOtp("existing@gmail.com", OtpPurpose.LINK_GOOGLE_ACCOUNT);

        // Step 2: With valid OTP -> Linked and logged in
        when(otpService.verifyEmailOtp("existing@gmail.com", "123456", OtpPurpose.LINK_GOOGLE_ACCOUNT))
                .thenReturn(true);
        when(accountRepository.save(any(Account.class))).thenAnswer(inv -> inv.getArgument(0));

        mockMvc.perform(post("/api/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "idToken": "link-token",
                                  "otpCode": "123456"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty());

        assertEquals("sub-link-999", existing.getGoogleSub());
        assertEquals("https://avatar", existing.getAvatar());
    }

    @Test
    @DisplayName("Suspended linked account is rejected with 403 Forbidden")
    void googleLogin_inactiveAccount_rejected() throws Exception {
        Account locked = Account.builder()
                .userId(UUID.randomUUID())
                .fullName("Tài Khoản Bị Khóa")
                .email("locked@gmail.com")
                .googleSub("sub-locked")
                .role(Role.ROLE_PATIENT)
                .isActive(false)
                .build();

        when(googleTokenVerifierService.verify("locked-token"))
                .thenReturn(new GoogleUserInfo("sub-locked", "locked@gmail.com", "Locked", null, true));
        when(accountRepository.findByGoogleSub("sub-locked")).thenReturn(Optional.of(locked));

        mockMvc.perform(post("/api/auth/google")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "idToken": "locked-token"
                                }
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false));
    }
}
