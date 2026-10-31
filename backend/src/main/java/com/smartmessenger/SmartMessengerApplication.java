package com.smartmessenger;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.messaging.support.MessageHeaderAccessor;

@SpringBootApplication
public class SmartMessengerApplication {
    public static void main(String[] args) {

        SpringApplication.run(SmartMessengerApplication.class, args);
        System.out.println("=================================================");
        System.out.println("GOC GAP GO BACKEND IS RUNNING ON PORT 8081");
        System.out.println("WEBSOCKET ENDPOINT: ws://localhost:8081/ws");
        System.out.println("=================================================");
    }
}
