package com.smartmessenger.controller;

import com.smartmessenger.dto.AuthResponse;
import com.smartmessenger.dto.LoginRequest;
import com.smartmessenger.dto.RegisterRequest;
import com.smartmessenger.dto.VerifyEmailRequest;
import com.smartmessenger.dto.GoogleLoginRequest;
import java.util.Map;
import com.smartmessenger.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final com.smartmessenger.service.PasswordResetService passwordResets;

    @PostMapping("/password/forgot")
    public ResponseEntity<Map<String, String>> forgot(@RequestBody Map<String, String> body) {
        passwordResets.request(body.get("email"));
        return ResponseEntity.ok(Map.of("message", "Nếu email có tài khoản, mã khôi phục đã được gửi."));
    }

    @PostMapping("/password/reset")
    public ResponseEntity<Map<String, String>> reset(@RequestBody Map<String, String> body) {
        passwordResets.confirm(body.get("email"), body.get("code"), body.get("password"));
        return ResponseEntity.ok(Map.of("message", "Đã đổi mật khẩu. Hãy đăng nhập lại."));
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, String>> register(@Valid @RequestBody RegisterRequest request) {
        authService.register(request);
        return ResponseEntity.ok(Map.of("message", "Mã xác minh đã được gửi tới email của bạn"));
    }

    @PostMapping("/register/verify")
    public ResponseEntity<AuthResponse> verify(@Valid @RequestBody VerifyEmailRequest request) {
        return ResponseEntity.ok(authService.verifyEmail(request));
    }

    @PostMapping("/google")
    public ResponseEntity<AuthResponse> google(@Valid @RequestBody GoogleLoginRequest request) {
        return ResponseEntity.ok(authService.googleLogin(request.getCredential()));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }
}
