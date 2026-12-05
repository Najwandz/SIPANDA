package com.sipanda.model;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.UUID;

public class ParkingTicket {
    private String ticketId;
    private String licensePlate;
    private String vehicleType;
    private String slotId;
    private LocalDateTime entryTime;
    private LocalDateTime exitTime;
    private long durationHours;
    private double totalFee;
    private String status;

    public ParkingTicket(Vehicle vehicle, String slotId) {
        this.ticketId = "SPD-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        this.licensePlate = vehicle.getLicensePlate();
        this.vehicleType = vehicle.getVehicleType();
        this.slotId = slotId;
        this.entryTime = vehicle.getEntryTime();
        this.status = "ACTIVE";
    }

    public void closeTicket(LocalDateTime exitTime, long hours, double fee) {
        this.exitTime = exitTime;
        this.durationHours = hours;
        this.totalFee = fee;
        this.status = "PAID";
    }

    public String toJson() {
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
        return String.format(
            "{\"ticketId\":\"%s\",\"licensePlate\":\"%s\",\"vehicleType\":\"%s\",\"slotId\":\"%s\",\"entryTime\":\"%s\",\"exitTime\":\"%s\",\"durationHours\":%d,\"totalFee\":%.0f,\"status\":\"%s\"}",
            ticketId, licensePlate, vehicleType, slotId,
            entryTime.format(fmt),
            exitTime != null ? exitTime.format(fmt) : "-",
            durationHours, totalFee, status
        );
    }

    public String getTicketId() { return ticketId; }
    public String getLicensePlate() { return licensePlate; }
    public String getSlotId() { return slotId; }
    public double getTotalFee() { return totalFee; }
    public String getStatus() { return status; }
}
