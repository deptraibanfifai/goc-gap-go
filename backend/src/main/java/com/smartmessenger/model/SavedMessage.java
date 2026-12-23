package com.smartmessenger.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

import java.time.LocalDateTime;

@Entity
@Table(name = "saved_messages", uniqueConstraints =
        @UniqueConstraint(columnNames = {"user_id", "message_id"}),
        indexes = @Index(name = "idx_saved_user_time", columnList = "user_id,saved_at,id"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class SavedMessage {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "message_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Message message;

    @Column(name = "saved_at", nullable = false)
    private LocalDateTime savedAt;
}
