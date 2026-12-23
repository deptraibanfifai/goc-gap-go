package com.smartmessenger.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import java.time.Instant;

@Entity
@Table(name = "pinned_messages", uniqueConstraints = @UniqueConstraint(columnNames = "message_id"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class PinnedMessage {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "message_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Message message;
    @Column(name = "pinned_at", nullable = false)
    private Instant pinnedAt;
}
