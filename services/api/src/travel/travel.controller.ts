import { Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type {
  TransportDto,
  TripDto,
  TripPlaceDto,
  TripSummaryDto,
} from '@chpli2/shared';
import { CurrentUser, type AuthPrincipal } from '../auth/current-user.decorator';
import { ValidatedBody, ValidatedQuery } from '../shared/validate-dto';
import { TravelPlacesService } from './travel-places.service';
import { TravelTransportsService } from './travel-transports.service';
import { TravelTripsService } from './travel-trips.service';
import {
  CreateTransportBody,
  CreateTripBody,
  CreateTripPlaceBody,
  ListTripsQuery,
  TransportDtoSchema,
  TripDtoSchema,
  TripPlaceDtoSchema,
  TripSummaryDtoSchema,
  UpdateTransportBody,
  UpdateTripBody,
  UpdateTripPlaceBody,
} from './travel.dto';

@ApiTags('travel')
@Controller('travel')
export class TravelController {
  constructor(
    @Inject(TravelTripsService) private readonly trips: TravelTripsService,
    @Inject(TravelPlacesService) private readonly places: TravelPlacesService,
    @Inject(TravelTransportsService) private readonly transports: TravelTransportsService,
  ) {}

  // ------------------------------------------------------------------ trips

  @Get('trips')
  @ApiOperation({ summary: 'List the current user travel trips' })
  @ApiOkResponse({ type: [TripSummaryDtoSchema] })
  listTrips(
    @CurrentUser() user: AuthPrincipal,
    @ValidatedQuery(ListTripsQuery) query: ListTripsQuery,
  ): Promise<TripSummaryDto[]> {
    return this.trips.list(user.userId, query);
  }

  @Post('trips')
  @ApiOperation({ summary: 'Create a trip with its day rows' })
  @ApiCreatedResponse({ type: TripDtoSchema })
  createTrip(
    @CurrentUser() user: AuthPrincipal,
    @ValidatedBody(CreateTripBody) body: CreateTripBody,
  ): Promise<TripDto> {
    return this.trips.create(user.userId, body);
  }

  @Get('trips/:id')
  @ApiOperation({ summary: 'Get a trip with places, days and transports' })
  @ApiOkResponse({ type: TripDtoSchema })
  getTrip(@CurrentUser() user: AuthPrincipal, @Param('id') id: string): Promise<TripDto> {
    return this.trips.get(user.userId, id);
  }

  @Patch('trips/:id')
  @ApiOperation({ summary: 'Update trip metadata or dates' })
  @ApiOkResponse({ type: TripDtoSchema })
  updateTrip(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') id: string,
    @ValidatedBody(UpdateTripBody) body: UpdateTripBody,
  ): Promise<TripDto> {
    return this.trips.update(user.userId, id, body);
  }

  @Delete('trips/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a trip and all its travel data' })
  @ApiNoContentResponse({ description: 'Trip deleted' })
  async deleteTrip(@CurrentUser() user: AuthPrincipal, @Param('id') id: string): Promise<void> {
    await this.trips.delete(user.userId, id);
  }

  // ---------------------------------------------------------------- places

  @Post('trips/:id/places')
  @ApiOperation({ summary: 'Create a country/city/location place inside a trip' })
  @ApiCreatedResponse({ type: TripPlaceDtoSchema })
  createPlace(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') tripId: string,
    @ValidatedBody(CreateTripPlaceBody) body: CreateTripPlaceBody,
  ): Promise<TripPlaceDto> {
    return this.places.create(user.userId, tripId, body);
  }

  @Patch('places/:id')
  @ApiOperation({ summary: 'Update a trip place' })
  @ApiOkResponse({ type: TripPlaceDtoSchema })
  updatePlace(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') id: string,
    @ValidatedBody(UpdateTripPlaceBody) body: UpdateTripPlaceBody,
  ): Promise<TripPlaceDto> {
    return this.places.update(user.userId, id, body);
  }

  @Delete('places/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete an unused trip place' })
  @ApiNoContentResponse({ description: 'Place deleted' })
  async deletePlace(@CurrentUser() user: AuthPrincipal, @Param('id') id: string): Promise<void> {
    await this.places.delete(user.userId, id);
  }

  // ------------------------------------------------------------ transports

  @Post('trips/:id/transports')
  @ApiOperation({ summary: 'Add a same-level transport segment' })
  @ApiCreatedResponse({ type: TransportDtoSchema })
  createTransport(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') tripId: string,
    @ValidatedBody(CreateTransportBody) body: CreateTransportBody,
  ): Promise<TransportDto> {
    return this.transports.create(user.userId, tripId, body);
  }

  @Patch('transports/:id')
  @ApiOperation({ summary: 'Update a transport segment' })
  @ApiOkResponse({ type: TransportDtoSchema })
  updateTransport(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') id: string,
    @ValidatedBody(UpdateTransportBody) body: UpdateTransportBody,
  ): Promise<TransportDto> {
    return this.transports.update(user.userId, id, body);
  }

  @Delete('transports/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a transport segment' })
  @ApiNoContentResponse({ description: 'Transport deleted' })
  async deleteTransport(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') id: string,
  ): Promise<void> {
    await this.transports.delete(user.userId, id);
  }
}
