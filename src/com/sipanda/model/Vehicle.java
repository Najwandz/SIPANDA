package com.sipanda.model;

import java.time.LocalDateTime;

public abstract class Vehicle {
    private String licensePlate;
    private String ownerName;
    private LocalDateTime entryTime;
    private String assignedSlotId;

    public Vehicle(String licensePlate, String ownerName) {
        this.licensePlate = licensePlate.toUpperCase();
        this.ownerName = ownerName;
        this.entryTime = LocalDateTime.now();
    }

    public abstract String getVehicleType();
    public abstract double calculateProgressiveFee(long hours);

    public String getLicensePlate() { return licensePlate; }
    public void setLicensePlate(String licensePlate) { this.licensePlate = licensePlate; }

    public String getOwnerName() { return ownerName; }
    public void setOwnerName(String ownerName) { this.ownerName = ownerName; }

    public LocalDateTime getEntryTime() { return entryTime; }
    public void setEntryTime(LocalDateTime entryTime) { this.entryTime = entryTime; }

    public String getAssignedSlotId() { return assignedSlotId; }
    public void setAssignedSlotId(String assignedSlotId) { this.assignedSlotId = assignedSlotId; }
}
