package com.sipanda.service;

import com.sipanda.exception.ParkingFullException;
import com.sipanda.exception.VehicleNotFoundException;
import com.sipanda.model.*;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;

public class ParkingManager {
    private final List<ParkingSlot> slots = new ArrayList<>();
    private final Map<String, Vehicle> activeVehicles = new HashMap<>();
    private final List<ParkingTicket> ticketHistory = new ArrayList<>();
    private final Map<String, UserAccount> users = new HashMap<>();
    private double totalRevenue = 0.0;

    public ParkingManager() {
        initializeUsers();
        initializeSlots();
        seedInitialData();
    }

    private void initializeUsers() {
        users.put("admin", new UserAccount("admin", "admin123", "Administrator SIPANDA", "ADMIN"));
        users.put("operator", new UserAccount("operator", "sipanda2026", "Petugas Gerbang SIPANDA", "OPERATOR"));
    }

    private void initializeSlots() {
        for (int i = 1; i <= 6; i++) {
            slots.add(new ParkingSlot("M-0" + i, "MOTORCYCLE"));
        }
        for (int i = 1; i <= 6; i++) {
            slots.add(new ParkingSlot("C-0" + i, "CAR"));
        }
        for (int i = 1; i <= 4; i++) {
            slots.add(new ParkingSlot("EV-0" + i, "EV"));
        }
        for (int i = 1; i <= 4; i++) {
            slots.add(new ParkingSlot("T-0" + i, "TRUCK"));
        }
    }

    private void seedInitialData() {
        try {
            Vehicle v1 = new Car("Z 1234 AB", "Budi Santoso");
            v1.setEntryTime(LocalDateTime.now().minusHours(2));
            parkVehicle(v1);

            Vehicle v2 = new Motorcycle("Z 5678 CD", "Siti Aminah");
            v2.setEntryTime(LocalDateTime.now().minusHours(1));
            parkVehicle(v2);

            Vehicle v3 = new ElectricVehicle("B 9012 EV", "Andi Wijaya");
            v3.setEntryTime(LocalDateTime.now().minusHours(3));
            parkVehicle(v3);

            Vehicle v4 = new Truck("D 7788 TR", "PT Logistik Jaya");
            v4.setEntryTime(LocalDateTime.now().minusHours(2));
            parkVehicle(v4);
        } catch (Exception ignored) {}
    }

    public UserAccount login(String username, String password) {
        UserAccount user = users.get(username);
        if (user != null && user.authenticate(password)) {
            return user;
        }
        return null;
    }

    public Vehicle createVehicle(String type, String plate, String owner) {
        switch (type.toUpperCase()) {
            case "MOTORCYCLE": return new Motorcycle(plate, owner);
            case "CAR": return new Car(plate, owner);
            case "EV": return new ElectricVehicle(plate, owner);
            case "TRUCK": return new Truck(plate, owner);
            default: throw new IllegalArgumentException("Jenis kendaraan tidak valid: " + type);
        }
    }

    public synchronized ParkingTicket parkVehicle(Vehicle vehicle) throws ParkingFullException {
        String plate = vehicle.getLicensePlate().toUpperCase();
        if (activeVehicles.containsKey(plate)) {
            throw new IllegalArgumentException("Kendaraan dengan plat " + plate + " sudah terparkir di area SIPANDA!");
        }

        ParkingSlot allocatedSlot = null;
        for (ParkingSlot slot : slots) {
            if (!slot.isOccupied() && slot.getAllowedType().equalsIgnoreCase(vehicle.getVehicleType())) {
                allocatedSlot = slot;
                break;
            }
        }

        if (allocatedSlot == null) {
            throw new ParkingFullException("AREA PARKIR SIPANDA PENUH untuk kategori " + vehicle.getVehicleType() + "! Tidak ada slot tersedia.");
        }

        allocatedSlot.occupy(vehicle);
        activeVehicles.put(plate, vehicle);
        ParkingTicket ticket = new ParkingTicket(vehicle, allocatedSlot.getSlotId());
        ticketHistory.add(0, ticket);
        return ticket;
    }

    public synchronized ParkingTicket checkoutVehicle(String licensePlate, int simulatedExtraHours) throws VehicleNotFoundException {
        String plate = licensePlate.toUpperCase().trim();
        Vehicle vehicle = activeVehicles.get(plate);
        if (vehicle == null) {
            throw new VehicleNotFoundException("Kendaraan dengan nomor polisi " + plate + " tidak ditemukan di area parkir SIPANDA.");
        }

        LocalDateTime exitTime = LocalDateTime.now().plusHours(simulatedExtraHours);
        long minutes = Duration.between(vehicle.getEntryTime(), exitTime).toMinutes();
        long hours = Math.max(1, (long) Math.ceil(minutes / 60.0));

        double fee = vehicle.calculateProgressiveFee(hours);
        totalRevenue += fee;

        for (ParkingSlot slot : slots) {
            if (slot.getSlotId().equals(vehicle.getAssignedSlotId())) {
                slot.release();
                break;
            }
        }
        activeVehicles.remove(plate);

        ParkingTicket activeTicket = null;
        for (ParkingTicket t : ticketHistory) {
            if (t.getLicensePlate().equals(plate) && "ACTIVE".equals(t.getStatus())) {
                t.closeTicket(exitTime, hours, fee);
                activeTicket = t;
                break;
            }
        }
        return activeTicket;
    }

    public String getDashboardStateJson() {
        StringBuilder slotsJson = new StringBuilder("[");
        for (int i = 0; i < slots.size(); i++) {
            ParkingSlot s = slots.get(i);
            Vehicle v = s.getCurrentVehicle();
            slotsJson.append(String.format(
                "{\"slotId\":\"%s\",\"allowedType\":\"%s\",\"occupied\":%b,\"plate\":\"%s\",\"owner\":\"%s\"}",
                s.getSlotId(), s.getAllowedType(), s.isOccupied(),
                v != null ? v.getLicensePlate() : "",
                v != null ? v.getOwnerName() : ""
            ));
            if (i < slots.size() - 1) slotsJson.append(",");
        }
        slotsJson.append("]");

        StringBuilder ticketsJson = new StringBuilder("[");
        int limit = Math.min(ticketHistory.size(), 15);
        for (int i = 0; i < limit; i++) {
            ticketsJson.append(ticketHistory.get(i).toJson());
            if (i < limit - 1) ticketsJson.append(",");
        }
        ticketsJson.append("]");

        long totalSlots = slots.size();
        long occupiedCount = slots.stream().filter(ParkingSlot::isOccupied).count();

        return String.format(
            "{\"totalSlots\":%d,\"occupiedSlots\":%d,\"availableSlots\":%d,\"totalRevenue\":%.0f,\"slots\":%s,\"tickets\":%s}",
            totalSlots, occupiedCount, (totalSlots - occupiedCount), totalRevenue, slotsJson, ticketsJson
        );
    }
}
