import { Injectable } from "@nestjs/common";

@Injectable()
export class PaymentService {
    async processPayment(amount: number, paymentMethod: string): Promise<boolean> {
        // Simulate payment processing logic
        console.log(`Processing payment of ${amount} using ${paymentMethod}`);
        // In a real-world scenario, integrate with a payment gateway here
        return true; // Simulate successful payment
    }
}