package com.sipanda.model;

public class Motorcycle extends Vehicle {
    public Motorcycle(String licensePlate, String ownerName) {
        super(licensePlate, ownerName);
    }

    @Override
    public String getVehicleType() {
        return "MOTORCYCLE";
    }

    @Override
    public double calculateProgressiveFee(long hours) {
        if (hours <= 1) return 2000.0;
        double fee = 2000.0 + (hours - 1) * 1000.0;
        return Math.min(fee, 15000.0);
    }
}
