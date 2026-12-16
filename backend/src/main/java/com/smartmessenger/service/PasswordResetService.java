package com.smartmessenger.service;

import com.smartmessenger.model.PasswordReset;
import com.smartmessenger.model.User;
import com.smartmessenger.model.UserStatus;
import com.smartmessenger.repository.PasswordResetRepository;
import com.smartmessenger.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Locale;

@Service @RequiredArgsConstructor
public class PasswordResetService {
    private final UserRepository users;
    private final PasswordResetRepository resets;
    private final PasswordEncoder encoder;
    private final JavaMailSender mail;
    private final SecureRandom random = new SecureRandom();
    @Value("${app.mail.from:}") private String from;

    @Value("${MAIL_DEV_CONSOLE:false}") private boolean devConsole;
    @org.springframework.beans.factory.annotation.Autowired
    private org.springframework.core.env.Environment environment;

    @Transactional
    public void request(String rawEmail) {
        String email = normalize(rawEmail);
        User user = users.findByEmail(email).orElse(null);
        // Do not disclose whether an account exists.
        if (user == null || user.getStatus() != UserStatus.ACTIVE) return;
        boolean consoleMode = DevelopmentMail.enabled(devConsole, environment);
        if (!consoleMode && from.isBlank()) throw new IllegalStateException("Chưa cấu hình SMTP và MAIL_FROM để gửi mã khôi phục");
        LocalDateTime now = LocalDateTime.now();
        PasswordReset pending = resets.findById(email).orElseGet(PasswordReset::new);
        if (pending.getSentAt() != null && pending.getSentAt().plusMinutes(1).isAfter(now)) return;
        String code = String.format("%06d", random.nextInt(1_000_000));
        pending.setEmail(email);
        pending.setCodeHash(encoder.encode(code));
        pending.setSentAt(now);
        pending.setExpiresAt(now.plusMinutes(10));
        pending.setAttempts(0);
        resets.save(pending);
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(email);
        message.setSubject("Góc Gặp Gỡ - khôi phục mật khẩu");
        message.setText("Mã đổi mật khẩu: " + code + "\nMã có hiệu lực 10 phút. Nếu không yêu cầu, hãy bỏ qua email này.");
        if (consoleMode) DevelopmentMail.write("RESET", email, code);
        else mail.send(message);
    }

    @Transactional(noRollbackFor = IllegalArgumentException.class)
    public void confirm(String rawEmail, String code, String password) {
        String email = normalize(rawEmail);
        if (code == null || !code.matches("[0-9]{6}") || password == null || password.length() < 8 || password.length() > 72)
            throw new IllegalArgumentException("Mã hoặc mật khẩu không hợp lệ (mật khẩu 8–72 ký tự)");
        PasswordReset pending = resets.findById(email).orElseThrow(() -> new IllegalArgumentException("Mã không hợp lệ hoặc đã hết hạn"));
        if (!pending.getExpiresAt().isAfter(LocalDateTime.now()) || pending.getAttempts() >= 5)
            throw new IllegalArgumentException("Mã không hợp lệ hoặc đã hết hạn");
        if (!encoder.matches(code, pending.getCodeHash())) {
            pending.setAttempts(pending.getAttempts() + 1);
            throw new IllegalArgumentException("Mã không hợp lệ hoặc đã hết hạn");
        }
        User user = users.findByEmail(email).filter(u -> u.getStatus() == UserStatus.ACTIVE)
                .orElseThrow(() -> new IllegalArgumentException("Mã không hợp lệ hoặc đã hết hạn"));
        user.setPassword(encoder.encode(password));
        users.save(user);
        resets.delete(pending);
    }

    private String normalize(String email) {
        if (email == null || !email.trim().matches("(?i)^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$"))
            throw new IllegalArgumentException("Email không hợp lệ");
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
