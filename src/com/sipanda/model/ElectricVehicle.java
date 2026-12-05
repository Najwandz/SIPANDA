package com.sipanda.model;

public class ElectricVehicle extends Vehicle {
    public ElectricVehicle(String licensePlate, String ownerName) {
        super(licensePlate, ownerName);
    }

    @Override
    public String getVehicleType() {
        return "EV";
    }

    @Override
    public double calculateProgressiveFee(long hours) {
        if (hours <= 1) return 7000.0;
        double fee = 7000.0 + (hours - 1) * 4000.0;
        return Math.min(fee, 45000.0);
    }
}
