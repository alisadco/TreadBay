package com.treadbay.backend.service;

import static org.junit.jupiter.api.Assertions.*;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.mail.MailException;

class MailerTest {

    @Test
    void isOffWithoutSettings() {
        assertFalse(new Mailer("", "", "", "", "").configured());
        assertFalse(new Mailer("smtp.example.com", "", "", "", "").configured()); // nobody to send as
        assertTrue(new Mailer("smtp.example.com", "", "me@example.com", "x", "").configured());
    }

    @Test
    void neverSendsThePasswordWithoutEncryption() throws Exception {
        List<String> heard = new ArrayList<>();
        try (var socket = new ServerSocket(0, 1, InetAddress.getLoopbackAddress())) {
            // a mail server that can't encrypt
            Thread server = Thread.startVirtualThread(() -> {
                try (var visitor = socket.accept()) {
                    var in = new BufferedReader(new InputStreamReader(visitor.getInputStream()));
                    var out = visitor.getOutputStream();
                    out.write("220 hi\r\n".getBytes());
                    for (String line; (line = in.readLine()) != null; ) {
                        heard.add(line);
                        out.write((line.startsWith("EHLO") ? "250-hi\r\n250 AUTH PLAIN LOGIN\r\n" : "250 ok\r\n").getBytes());
                    }
                } catch (java.io.IOException e) {
                    // the mailer hung up
                }
            });
            var mailer = new Mailer("127.0.0.1", String.valueOf(socket.getLocalPort()), "me@example.com", "secret", "");
            assertThrows(MailException.class, () -> mailer.send("you@example.com", "Hi", "Hello"));
            server.join(5000);
        }
        assertTrue(heard.stream().noneMatch(line -> line.startsWith("AUTH")), heard.toString());
    }
}
