package com.smartmessenger.dto;
import java.util.List;
public record PollDto(Long id, String question, List<String> options, List<Long> counts,
                      int userChoice, boolean closed, boolean canClose, String creatorName) {}
