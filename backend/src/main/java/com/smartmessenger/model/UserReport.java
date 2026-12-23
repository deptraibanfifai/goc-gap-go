package com.smartmessenger.model;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "user_reports", indexes = {@Index(name="idx_report_status_created", columnList="status,created_at"), @Index(name="idx_report_reporter_created", columnList="reporter_id,created_at")})
@Getter @Setter @NoArgsConstructor
public class UserReport {
    public enum Status { OPEN, RESOLVED, DISMISSED }
    public enum Reason { SPAM, HARASSMENT, INAPPROPRIATE, OTHER }
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="reporter_id", nullable=false) private User reporter;
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="target_id", nullable=false) private User target;
    // Snapshot identifier deliberately has no message FK: deleting a chat preserves its report.
    private Long messageId;
    @Column(length=4000) private String messageSnapshot;
    @Enumerated(EnumType.STRING) @Column(nullable=false, length=30) private Reason reason;
    @Column(length=2000) private String details;
    @Enumerated(EnumType.STRING) @Column(nullable=false, length=20) private Status status = Status.OPEN;
    @Column(name="created_at", nullable=false) private LocalDateTime createdAt;
    @Column(length=2000) private String adminNote;
    @ManyToOne(fetch=FetchType.LAZY) private User reviewer;
    private LocalDateTime reviewedAt;
}
