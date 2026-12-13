//no-ai
import { BaseDateTimeEntity } from "../../../database/entities/base.entity";


import {  Column,  Entity,  OneToMany,  PrimaryGeneratedColumn } from "typeorm";
import { TicketTypeEntity } from "./ticketTypes.entity";

@Entity('events')
export class EventEntity extends BaseDateTimeEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'text', nullable: true })
  description: string;
  
  @Column({ type: 'varchar', length: 255, nullable: true })
  venue: string;

  @Column({ name: 'starts_at', type: 'timestamptz'})
  startsAt: Date;

  @Column({ name: 'ends_at', type: 'timestamptz', nullable: true })
  endsAt: Date;

  @OneToMany(() => TicketTypeEntity, (ticketType) => ticketType.event)
  ticketTypes: TicketTypeEntity[];
}