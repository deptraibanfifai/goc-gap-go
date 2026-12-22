package com.smartmessenger.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.Base64;

import static org.junit.jupiter.api.Assertions.*;

class CommunityMediaStorageTest {
    @TempDir Path directory;

    @Test
    void storesJpgWithJpegExtension() throws Exception {
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(2, 2, BufferedImage.TYPE_INT_RGB), "jpeg", bytes);
        var storage = new CommunityMediaStorage(directory.toString());

        String url = storage.store(new MockMultipartFile("file", "photo.jpg", "image/jpeg", bytes.toByteArray()));

        assertTrue(url.endsWith(".jpg"));
    }

    @Test
    void storesWebpWithImageWebpContentType() throws Exception {
        byte[] bytes = Base64.getDecoder().decode("UklGRh4AAABXRUJQVlA4TBEAAAAvAkAAAAdQqOIVuf+BiOh/AAA=");
        var storage = new CommunityMediaStorage(directory.toString());
        String url = storage.store(new MockMultipartFile("file", "photo.webp", "image/webp", bytes));

        var response = storage.read(url.substring("/api/community/media/".length()));

        assertTrue(url.endsWith(".webp"));
        assertEquals(MediaType.parseMediaType("image/webp"), response.getHeaders().getContentType());
    }

    @Test
    void rejectsWebpImagesAboveThePixelLimit() {
        byte[] bytes = Base64.getDecoder().decode("UklGRh4AAABXRUJQVlA4TBEAAAAvAkAAAAdQqOIVuf+BiOh/AAA=");
        bytes[21] = (byte) 0x87;
        bytes[22] = (byte) 0xd3;
        bytes[23] = (byte) 0xe1;
        bytes[24] = 0x04;
        var storage = new CommunityMediaStorage(directory.toString());

        assertThrows(ResponseStatusException.class, () -> storage.store(
                new MockMultipartFile("file", "large.webp", "image/webp", bytes)));
    }

    @Test
    void rejectsWebpFilesWithUnknownImageChunks() {
        byte[] bytes = new byte[20];
        System.arraycopy("RIFF".getBytes(StandardCharsets.US_ASCII), 0, bytes, 0, 4);
        bytes[4] = 12;
        System.arraycopy("WEBP".getBytes(StandardCharsets.US_ASCII), 0, bytes, 8, 4);
        System.arraycopy("JUNK".getBytes(StandardCharsets.US_ASCII), 0, bytes, 12, 4);
        var storage = new CommunityMediaStorage(directory.toString());

        assertThrows(ResponseStatusException.class, () -> storage.store(
                new MockMultipartFile("file", "invalid.webp", "image/webp", bytes)));
    }
}
