package com.smartmessenger.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

@Entity
@Table(name = "group_reminders")
@Getter
@Setter
@NoArgsConstructor
public class GroupReminder {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(nullable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  private Conversation conversation;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(nullable = false)
  @OnDelete(action = OnDeleteAction.CASCADE)
  private User creator;

  @Column(nullable = false, length = 160)
  private String title;

  @Column(nullable = false)
  private java.time.Instant dueAt;

  @Column(nullable = false)
  private java.time.Instant createdAt;

  private java.time.Instant deliveredAt;
}
