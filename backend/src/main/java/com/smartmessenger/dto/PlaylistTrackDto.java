package com.smartmessenger.dto;

public record PlaylistTrackDto(Long id, String title, String url, String provider,
                               Long addedById, String addedByName, long votes, boolean voted, boolean canRemove) {}
