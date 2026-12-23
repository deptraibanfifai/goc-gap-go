package com.smartmessenger.controller;
import com.smartmessenger.dto.UserReportDto;
import com.smartmessenger.service.ReportService;
import com.smartmessenger.security.UserDetailsImpl;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;
import java.util.Map;
@RestController @RequestMapping("/api/reports") @RequiredArgsConstructor
@PreAuthorize("hasAuthority('ROLE_USER')")
public class UserReportController {
    private final ReportService reports;
    @PostMapping public ResponseEntity<Map<String,String>> create(@AuthenticationPrincipal UserDetailsImpl actor, @RequestBody UserReportDto.Create body) {
        reports.create(actor.getId(), body);
        return ResponseEntity.status(201).body(Map.of("message", "Đã gửi báo cáo riêng tư đến quản trị viên."));
    }
}
