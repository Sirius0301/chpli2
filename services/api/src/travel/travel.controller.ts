import { Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type {
  ActivityDto,
  MealDto,
  StayDto,
  TransportDto,
  TripDto,
  TripNoteDto,
  TripPlaceDto,
  TripSummaryDto,
} from '@chpli2/shared';
import { CurrentUser, type AuthPrincipal } from '../auth/current-user.decorator';
import { ValidatedBody, ValidatedQuery } from '../shared/validate-dto';
import { TravelActivitiesService } from './travel-activities.service';
import { TravelMealsService } from './travel-meals.service';
import { TravelNotesService } from './travel-notes.service';
import { TravelStaysService } from './travel-stays.service';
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
import {
  ActivityDtoSchema,
  CreateActivityBody,
  CreateMealBody,
  CreateTripNoteBody,
  MealDtoSchema,
  TripNoteDtoSchema,
  UpdateActivityBody,
  UpdateMealBody,
  UpdateTripNoteBody,
} from './travel-itinerary.dto';
import {
  CreateStayBody,
  StayDtoSchema,
  UpdateStayBody,
} from './travel-stay.dto';

@ApiTags('travel')
@Controller('travel')
export class TravelController {
  constructor(
    @Inject(TravelTripsService) private readonly trips: TravelTripsService,
    @Inject(TravelPlacesService) private readonly places: TravelPlacesService,
    @Inject(TravelTransportsService) private readonly transports: TravelTransportsService,
    @Inject(TravelActivitiesService) private readonly activities: TravelActivitiesService,
    @Inject(TravelMealsService) private readonly meals: TravelMealsService,
    @Inject(TravelNotesService) private readonly notes: TravelNotesService,
    @Inject(TravelStaysService) private readonly stays: TravelStaysService,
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

  // ---------------------------------------------------------------- activities

  @Post('trips/:id/activities')
  @ApiOperation({ summary: 'Create a trip activity' })
  @ApiCreatedResponse({ type: ActivityDtoSchema })
  createActivity(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') tripId: string,
    @ValidatedBody(CreateActivityBody) body: CreateActivityBody,
  ): Promise<ActivityDto> {
    return this.activities.create(user.userId, tripId, body);
  }

  @Patch('activities/:id')
  @ApiOperation({ summary: 'Update a trip activity' })
  @ApiOkResponse({ type: ActivityDtoSchema })
  updateActivity(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') id: string,
    @ValidatedBody(UpdateActivityBody) body: UpdateActivityBody,
  ): Promise<ActivityDto> {
    return this.activities.update(user.userId, id, body);
  }

  @Delete('activities/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a trip activity' })
  @ApiNoContentResponse({ description: 'Activity deleted' })
  async deleteActivity(@CurrentUser() user: AuthPrincipal, @Param('id') id: string): Promise<void> {
    await this.activities.delete(user.userId, id);
  }

  // -------------------------------------------------------------------- meals

  @Post('trips/:id/meals')
  @ApiOperation({ summary: 'Create a trip meal' })
  @ApiCreatedResponse({ type: MealDtoSchema })
  createMeal(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') tripId: string,
    @ValidatedBody(CreateMealBody) body: CreateMealBody,
  ): Promise<MealDto> {
    return this.meals.create(user.userId, tripId, body);
  }

  @Patch('meals/:id')
  @ApiOperation({ summary: 'Update a trip meal' })
  @ApiOkResponse({ type: MealDtoSchema })
  updateMeal(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') id: string,
    @ValidatedBody(UpdateMealBody) body: UpdateMealBody,
  ): Promise<MealDto> {
    return this.meals.update(user.userId, id, body);
  }

  @Delete('meals/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a trip meal' })
  @ApiNoContentResponse({ description: 'Meal deleted' })
  async deleteMeal(@CurrentUser() user: AuthPrincipal, @Param('id') id: string): Promise<void> {
    await this.meals.delete(user.userId, id);
  }

  // --------------------------------------------------------------- trip notes

  @Post('trips/:id/notes')
  @ApiOperation({ summary: 'Create a local trip note' })
  @ApiCreatedResponse({ type: TripNoteDtoSchema })
  createTripNote(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') tripId: string,
    @ValidatedBody(CreateTripNoteBody) body: CreateTripNoteBody,
  ): Promise<TripNoteDto> {
    return this.notes.create(user.userId, tripId, body);
  }

  @Patch('notes/:id')
  @ApiOperation({ summary: 'Update a local trip note' })
  @ApiOkResponse({ type: TripNoteDtoSchema })
  updateTripNote(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') id: string,
    @ValidatedBody(UpdateTripNoteBody) body: UpdateTripNoteBody,
  ): Promise<TripNoteDto> {
    return this.notes.update(user.userId, id, body);
  }

  @Delete('notes/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a local trip note' })
  @ApiNoContentResponse({ description: 'Trip note deleted' })
  async deleteTripNote(@CurrentUser() user: AuthPrincipal, @Param('id') id: string): Promise<void> {
    await this.notes.delete(user.userId, id);
  }

  // -------------------------------------------------------------------- stays

  @Post('trips/:id/stays')
  @ApiOperation({ summary: 'Create a trip stay' })
  @ApiCreatedResponse({ type: StayDtoSchema })
  createStay(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') tripId: string,
    @ValidatedBody(CreateStayBody) body: CreateStayBody,
  ): Promise<StayDto> {
    return this.stays.create(user.userId, tripId, body);
  }

  @Patch('stays/:id')
  @ApiOperation({ summary: 'Update a trip stay' })
  @ApiOkResponse({ type: StayDtoSchema })
  updateStay(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') id: string,
    @ValidatedBody(UpdateStayBody) body: UpdateStayBody,
  ): Promise<StayDto> {
    return this.stays.update(user.userId, id, body);
  }

  @Delete('stays/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a trip stay' })
  @ApiNoContentResponse({ description: 'Stay deleted' })
  async deleteStay(@CurrentUser() user: AuthPrincipal, @Param('id') id: string): Promise<void> {
    await this.stays.delete(user.userId, id);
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
