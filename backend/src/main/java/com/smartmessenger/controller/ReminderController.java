package com.smartmessenger.controller;

import com.smartmessenger.dto.*;
import com.smartmessenger.security.UserDetailsImpl;
import com.smartmessenger.service.ReminderService;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@PreAuthorize("hasRole('USER')")
public class ReminderController {
  private final ReminderService service;

  public record CreateReminder(String title, String dueAt) {}

  public record MuteRequest(Integer minutes) {}

  @GetMapping("/conversations/{id}/reminders")
  public List<ReminderDto> list(
      @PathVariable Long id,
      @RequestParam(defaultValue = "0") int page,
      @AuthenticationPrincipal UserDetailsImpl u) {
    return service.list(id, u.getId(), page);
  }

  @PostMapping("/conversations/{id}/reminders")
  public ReminderDto create(
      @PathVariable Long id,
      @RequestBody CreateReminder body,
      @AuthenticationPrincipal UserDetailsImpl u) {
    return service.create(id, u.getId(), body.title(), body.dueAt());
  }

  @DeleteMapping("/conversations/{id}/reminders/{reminderId}")
  public void cancel(
      @PathVariable Long id,
      @PathVariable Long reminderId,
      @AuthenticationPrincipal UserDetailsImpl u) {
    service.cancel(id, reminderId, u.getId());
  }

  @GetMapping("/notifications")
  public List<NotificationDto> notifications(@AuthenticationPrincipal UserDetailsImpl u) {
    return service.notifications(u.getId());
  }

  @PutMapping("/notifications/{id}/read")
  public NotificationDto read(@PathVariable Long id, @AuthenticationPrincipal UserDetailsImpl u) {
    return service.read(id, u.getId());
  }

  @GetMapping("/conversation-preferences/muted")
  public List<Long> muted(@AuthenticationPrincipal UserDetailsImpl u) {
    return service.muted(u.getId());
  }

  @PutMapping("/conversations/{id}/mute")
  public void mute(
      @PathVariable Long id,
      @RequestBody MuteRequest body,
      @AuthenticationPrincipal UserDetailsImpl u) {
    service.mute(id, u.getId(), body.minutes());
  }

  @DeleteMapping("/conversations/{id}/mute")
  public void unmute(@PathVariable Long id, @AuthenticationPrincipal UserDetailsImpl u) {
    service.unmute(id, u.getId());
  }
}
