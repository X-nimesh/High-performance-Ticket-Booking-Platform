import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { UserEntity } from "./users.entity";
import { TicketTypeEntity } from "./ticketTypes.entity";
import { BaseDateTimeEntity } from "../../../database/entities/base.entity";


//no-ai

@Entity('bookings')
@Check('CHK_booking_quantity', '"quantity" > 0')
@Check('CHK_booking_unit_price', '"unit_price" >= 0')
export class BookingEntity extends BaseDateTimeEntity {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ManyToOne(() => UserEntity, { onDelete: 'RESTRICT', nullable: false })
    @JoinColumn({ name: 'user_id' })
    user: UserEntity;

    @ManyToOne(() => TicketTypeEntity, { onDelete: 'RESTRICT', nullable: false })
    @JoinColumn({ name: 'ticket_type_id' })
    ticketType: TicketTypeEntity;

    @Column({type: 'int'})
    quantity: number;

    // The unit price of the ticket at the time of booking for historical accuracy, 
    // as ticket prices may change over time.
    @Column({ name: 'unit_price', type: 'int' })
    unitPrice: number;

    @Column({ type: 'varchar', length: 255 })
    status: string;

    @Column({ name: 'idempotency_key', type: 'varchar', length: 255, unique: true })
    idempotencyKey: string;
}