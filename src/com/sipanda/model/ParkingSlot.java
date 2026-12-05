package com.sipanda.model;

public class ParkingSlot {
    private String slotId;
    private String allowedType;
    private boolean occupied;
    private Vehicle currentVehicle;

    public ParkingSlot(String slotId, String allowedType) {
        this.slotId = slotId;
        this.allowedType = allowedType;
        this.occupied = false;
        this.currentVehicle = null;
    }

    public void occupy(Vehicle vehicle) {
        this.currentVehicle = vehicle;
        this.occupied = true;
        vehicle.setAssignedSlotId(this.slotId);
    }

    public void release() {
        this.currentVehicle = null;
        this.occupied = false;
    }

    public String getSlotId() { return slotId; }
    public String getAllowedType() { return allowedType; }
    public boolean isOccupied() { return occupied; }
    public Vehicle getCurrentVehicle() { return currentVehicle; }
}
