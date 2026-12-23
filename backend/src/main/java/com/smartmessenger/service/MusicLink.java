package com.smartmessenger.service;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

public record MusicLink(String url, String provider) {
    private static final Pattern VIDEO_ID = Pattern.compile("[A-Za-z0-9_-]{11}");
    private static final Pattern SPOTIFY_PATH = Pattern.compile("/(?:intl-[a-z]{2}/)?track/([A-Za-z0-9]{22})");
    private static final Pattern VIDEO_PATH = Pattern.compile("/(?:shorts|live)/([A-Za-z0-9_-]{11})");

    public static MusicLink parse(String value) {
        try {
            if (value == null || value.length() > 2048) throw new IllegalArgumentException();
            String text = value.trim();
            if (text.chars().anyMatch(c -> c <= 32)) throw new IllegalArgumentException();
            URI uri = URI.create(text);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null
                    || uri.getUserInfo() != null || (uri.getPort() != -1 && uri.getPort() != 443))
                throw new IllegalArgumentException();
            String host = uri.getHost().toLowerCase(Locale.ROOT);
            String path = uri.getRawPath();
            String video = null;
            if ("youtu.be".equals(host) && path.length() > 1) video = path.substring(1);
            if (Set.of("youtube.com", "www.youtube.com", "music.youtube.com").contains(host)) {
                if ("/watch".equals(path) && uri.getRawQuery() != null) {
                    for (String part : uri.getRawQuery().split("&")) {
                        String[] pair = part.split("=", 2);
                        if (pair.length == 2 && "v".equals(URLDecoder.decode(pair[0], StandardCharsets.UTF_8))) {
                            video = URLDecoder.decode(pair[1], StandardCharsets.UTF_8);
                            break;
                        }
                    }
                } else {
                    var match = VIDEO_PATH.matcher(path);
                    if (match.matches()) video = match.group(1);
                }
            }
            if (video != null && VIDEO_ID.matcher(video).matches())
                return new MusicLink("https://www.youtube.com/watch?v=" + video, "YouTube");
            var spotify = SPOTIFY_PATH.matcher(path);
            if ("open.spotify.com".equals(host) && spotify.matches())
                return new MusicLink("https://open.spotify.com/track/" + spotify.group(1), "Spotify");
        } catch (IllegalArgumentException ignored) {
            // Invalid links are reported with the same message as unsupported hosts.
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dùng link video YouTube hoặc bài hát Spotify hợp lệ (HTTPS)");
    }
}
