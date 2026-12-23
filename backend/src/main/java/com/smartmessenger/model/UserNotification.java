package com.smartmessenger.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

@Entity
@Table(
    name = "user_notifications",
    uniqueConstraints = @UniqueConstraint(columnNames = {"reminder_id", "user_id"}))
@Getter
@Setter
@NoArgsConstructor
public class UserNotification {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "reminder_id", nullable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  private GroupReminder reminder;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "user_id", nullable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  private User user;

  @Column(nullable = false, length = 160)
  private String title;

  @Column(nullable = false, length = 300)
  private String body;

  @Column(nullable = false)
  private Long conversationId;

  @Column(nullable = false)
  private java.time.Instant createdAt;

  private java.time.Instant readAt;
}
