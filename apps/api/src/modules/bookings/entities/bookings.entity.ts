

import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { UserEntity } from "./users.entity";
import { TicketTypeEntity } from "./ticketTypes.entity";
import { BaseDateTimeEntity } from "../../../database/entities/base.entity";


//no-ai

@Entity('bookings')
export class BookingEntity extends BaseDateTimeEntity {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'user_id' })
    user: UserEntity;

    @ManyToOne(() => TicketTypeEntity, { onDelete: 'CASCADE' })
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