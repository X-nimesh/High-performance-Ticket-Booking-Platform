//no-ai

import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { EventEntity } from "./events.model";

@Entity('ticket_types')
export class TicketTypeEntity {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ length: 255 })
    name: string;

    @Column({ type: 'decimal', precision: 10, scale: 2 })
    price: number;

    @Column({ name: 'total_seats', type: 'int' })
    totalSeats: number;

    @Column({ name: 'available_seats', type: 'int' })
    availableSeats: number;

    @ManyToOne(() => EventEntity, (event) => event.ticketTypes, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'event_id' })
    event: EventEntity;

    @Column({ name: 'event_id', type: 'uuid' })
    eventId: string;
}