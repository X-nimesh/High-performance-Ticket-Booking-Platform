//no-ai
import { BaseEntity, Column,  Entity,  JoinColumn,  ManyToOne,  PrimaryGeneratedColumn } from "typeorm";

export class BaseDateTimeEntity extends BaseEntity {
    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
    createdAt: Date;

    @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
    updatedAt: Date;
}