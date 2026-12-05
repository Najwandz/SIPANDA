package com.sipanda.model;

public class Car extends Vehicle {
    public Car(String licensePlate, String ownerName) {
        super(licensePlate, ownerName);
    }

    @Override
    public String getVehicleType() {
        return "CAR";
    }

    @Override
    public double calculateProgressiveFee(long hours) {
        if (hours <= 1) return 5000.0;
        double fee = 5000.0 + (hours - 1) * 3000.0;
        return Math.min(fee, 35000.0);
    }
}
