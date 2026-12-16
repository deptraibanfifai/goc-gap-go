package com.smartmessenger.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import java.time.LocalDateTime;

@Entity
@Table(name = "password_resets")
@Getter @Setter
public class PasswordReset {
    @Id @Column(length = 254) private String email;
    @Column(nullable = false, length = 100) private String codeHash;
    @Column(nullable = false) private LocalDateTime sentAt;
    @Column(nullable = false) private LocalDateTime expiresAt;
    @Column(nullable = false) private int attempts;
}
