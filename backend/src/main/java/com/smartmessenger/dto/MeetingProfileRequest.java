package com.smartmessenger.dto;

public record MeetingProfileRequest(String bio, String interests, String openingQuestion,
                                    String websiteUrl, boolean visible) { }
