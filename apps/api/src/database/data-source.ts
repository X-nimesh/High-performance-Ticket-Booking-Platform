import 'reflect-metadata';
import { DataSource } from 'typeorm';
import configuration from '../config/configuration';
import { buildDataSourceOptions } from './typeorm-options';

/**
 * TypeORM CLI data source.
 *
 * This file is used by `typeorm-ts-node-commonjs` for migration commands. It reads the
 * same environment configuration as the API, but it does not start Nest or open a
 * second runtime pool.
 */
const { database } = configuration();

export const AppDataSource = new DataSource(buildDataSourceOptions(database));
