package com.smartmessenger.service;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.*;

class ImageUploadValidatorTest {
    @Test
    void rejectsJpegHeaderWithInvalidImageData() {
        byte[] bytes = new byte[30];
        bytes[0] = (byte) 0xff;
        bytes[1] = (byte) 0xd8;
        bytes[2] = (byte) 0xff;
        var image = new MockMultipartFile("images", "photo.jpg", "image/jpeg", bytes);

        assertThrows(ResponseStatusException.class, () -> ImageUploadValidator.validate(image));
    }

    @Test
    void rejectsUnsupportedImageSignatures() {
        var image = new MockMultipartFile("images", "photo.gif", "image/gif",
                "GIF89a".getBytes(StandardCharsets.US_ASCII));

        assertThrows(ResponseStatusException.class, () -> ImageUploadValidator.validate(image));
    }
}
