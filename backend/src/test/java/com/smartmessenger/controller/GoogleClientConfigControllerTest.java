package com.smartmessenger.controller;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import static org.junit.jupiter.api.Assertions.*;
class GoogleClientConfigControllerTest {
    @Test void exposesOnlyThePublicWebClientIdAndDoesNotCacheIt() {
        var controller = new GoogleClientConfigController();
        ReflectionTestUtils.setField(controller, "clientId", " 123-test.apps.googleusercontent.com ");
        var response = controller.config();
        assertEquals(true, response.getBody().get("enabled"));
        assertEquals("123-test.apps.googleusercontent.com", response.getBody().get("clientId"));
        assertEquals(2, response.getBody().size());
        assertEquals("no-store", response.getHeaders().getCacheControl());
    }
    @Test void malformedConfigurationIsReportedDisabled() {
        var controller = new GoogleClientConfigController();
        ReflectionTestUtils.setField(controller, "clientId", "replace-me");
        assertEquals(false, controller.config().getBody().get("enabled"));
        assertEquals("", controller.config().getBody().get("clientId"));
    }
}
