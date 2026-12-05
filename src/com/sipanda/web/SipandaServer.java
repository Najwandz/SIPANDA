package com.sipanda.web;

import com.sipanda.exception.ParkingFullException;
import com.sipanda.exception.VehicleNotFoundException;
import com.sipanda.model.ParkingTicket;
import com.sipanda.model.UserAccount;
import com.sipanda.model.Vehicle;
import com.sipanda.service.ParkingManager;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.*;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.HashMap;
import java.util.Map;

public class SipandaServer {
    private static final ParkingManager parkingManager = new ParkingManager();

    public static void main(String[] args) throws IOException {
        int port = 8080;
        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);

        server.createContext("/", SipandaServer::handleStaticFiles);
        server.createContext("/api/login", SipandaServer::handleLogin);
        server.createContext("/api/status", SipandaServer::handleStatus);
        server.createContext("/api/checkin", SipandaServer::handleCheckIn);
        server.createContext("/api/checkout", SipandaServer::handleCheckOut);

        server.setExecutor(null);
        System.out.println("=========================================================");
        System.out.println("  SIPANDA - SISTEM PARKIR KENDARAAN (D01) v2.0 3D AKTIF");
        System.out.println("  Buka Browser Anda ke: http://localhost:" + port);
        System.out.println("=========================================================");
        server.start();
    }

    private static void handleStaticFiles(HttpExchange exchange) throws IOException {
        String path = exchange.getRequestURI().getPath();
        if (path.equals("/")) path = "/index.html";

        Path filePath = Paths.get("web" + path);
        if (Files.exists(filePath) && !Files.isDirectory(filePath)) {
            String contentType = "text/html; charset=UTF-8";
            if (path.endsWith(".css")) contentType = "text/css; charset=UTF-8";
            else if (path.endsWith(".js")) contentType = "application/javascript; charset=UTF-8";

            byte[] bytes = Files.readAllBytes(filePath);
            exchange.getResponseHeaders().set("Content-Type", contentType);
            exchange.sendResponseHeaders(200, bytes.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(bytes);
            }
        } else {
            String notFound = "404 Not Found";
            exchange.sendResponseHeaders(404, notFound.length());
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(notFound.getBytes());
            }
        }
    }

    private static void handleLogin(HttpExchange exchange) throws IOException {
        if (!"POST".equalsIgnoreCase(exchange.getRequestMethod())) {
            sendJson(exchange, 405, "{\"success\":false,\"message\":\"Method not allowed\"}");
            return;
        }
        Map<String, String> params = parseFormBody(exchange);
        String username = params.getOrDefault("username", "");
        String password = params.getOrDefault("password", "");

        UserAccount user = parkingManager.login(username, password);
        if (user != null) {
            String json = String.format(
                "{\"success\":true,\"username\":\"%s\",\"fullName\":\"%s\",\"role\":\"%s\"}",
                user.getUsername(), user.getFullName(), user.getRole()
            );
            sendJson(exchange, 200, json);
        } else {
            sendJson(exchange, 401, "{\"success\":false,\"message\":\"Username atau password salah!\"}");
        }
    }

    private static void handleStatus(HttpExchange exchange) throws IOException {
        sendJson(exchange, 200, parkingManager.getDashboardStateJson());
    }

    private static void handleCheckIn(HttpExchange exchange) throws IOException {
        if (!"POST".equalsIgnoreCase(exchange.getRequestMethod())) {
            sendJson(exchange, 405, "{\"success\":false,\"message\":\"Method not allowed\"}");
            return;
        }
        Map<String, String> params = parseFormBody(exchange);
        String type = params.getOrDefault("type", "CAR");
        String plate = params.getOrDefault("plate", "").trim();
        String owner = params.getOrDefault("owner", "Pengunjung").trim();

        if (plate.isEmpty()) {
            sendJson(exchange, 400, "{\"success\":false,\"message\":\"Nomor polisi wajib diisi!\"}");
            return;
        }

        try {
            Vehicle vehicle = parkingManager.createVehicle(type, plate, owner.isEmpty() ? "Pengunjung" : owner);
            ParkingTicket ticket = parkingManager.parkVehicle(vehicle);
            String response = String.format(
                "{\"success\":true,\"message\":\"Kendaraan %s masuk ke slot %s\",\"ticket\":%s}",
                vehicle.getLicensePlate(), vehicle.getAssignedSlotId(), ticket.toJson()
            );
            sendJson(exchange, 200, response);
        } catch (ParkingFullException e) {
            sendJson(exchange, 409, "{\"success\":false,\"full\":true,\"message\":\"" + escapeJson(e.getMessage()) + "\"}");
        } catch (Exception e) {
            sendJson(exchange, 400, "{\"success\":false,\"message\":\"" + escapeJson(e.getMessage()) + "\"}");
        }
    }

    private static void handleCheckOut(HttpExchange exchange) throws IOException {
        if (!"POST".equalsIgnoreCase(exchange.getRequestMethod())) {
            sendJson(exchange, 405, "{\"success\":false,\"message\":\"Method not allowed\"}");
            return;
        }
        Map<String, String> params = parseFormBody(exchange);
        String plate = params.getOrDefault("plate", "");
        int extraHours = 0;
        try {
            extraHours = Integer.parseInt(params.getOrDefault("extraHours", "0"));
        } catch (NumberFormatException ignored) {}

        try {
            ParkingTicket ticket = parkingManager.checkoutVehicle(plate, extraHours);
            String response = String.format(
                "{\"success\":true,\"message\":\"Check-out berhasil! Tarif progresif: Rp %.0f\",\"ticket\":%s}",
                ticket.getTotalFee(), ticket.toJson()
            );
            sendJson(exchange, 200, response);
        } catch (VehicleNotFoundException e) {
            sendJson(exchange, 404, "{\"success\":false,\"message\":\"" + escapeJson(e.getMessage()) + "\"}");
        }
    }

    private static Map<String, String> parseFormBody(HttpExchange exchange) throws IOException {
        InputStreamReader isr = new InputStreamReader(exchange.getRequestBody(), StandardCharsets.UTF_8);
        BufferedReader br = new BufferedReader(isr);
        String body = br.readLine();
        Map<String, String> map = new HashMap<>();
        if (body != null) {
            for (String pair : body.split("&")) {
                String[] kv = pair.split("=", 2);
                if (kv.length == 2) {
                    map.put(URLDecoder.decode(kv[0], "UTF-8"), URLDecoder.decode(kv[1], "UTF-8"));
                }
            }
        }
        return map;
    }

    private static void sendJson(HttpExchange exchange, int statusCode, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json; charset=UTF-8");
        exchange.sendResponseHeaders(statusCode, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }

    private static String escapeJson(String text) {
        return text.replace("\"", "'");
    }
}
