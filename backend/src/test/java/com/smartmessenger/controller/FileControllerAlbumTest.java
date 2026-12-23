package com.smartmessenger.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class FileControllerAlbumTest {
    @Test
    void albumPayloadKeepsCaptionAndEveryImage() throws Exception {
        String json = FileController.albumPayload("Xin chào \"bạn\"", List.of("/api/files/1/a.jpg", "/api/files/1/b.png"));
        JsonNode node = new ObjectMapper().readTree(json);
        assertEquals("Xin chào \"bạn\"", node.get("caption").asText());
        assertEquals(List.of("/api/files/1/a.jpg", "/api/files/1/b.png"),
                List.of(node.get("images").get(0).asText(), node.get("images").get(1).asText()));
    }
}
