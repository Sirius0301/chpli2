import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Response } from 'express';
import { Readable } from 'node:stream';
import {
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type {
  ActivityDto,
  ExpenseDto,
  ImportBatchDto,
  MealDto,
  PhotoDto,
  RecentPhotoDto,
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
import { TravelPhotosService } from './travel-photos.service';
import { TravelExpensesService } from './travel-expenses.service';
import { TravelExchangeRatesService } from './travel-exchange-rates.service';
import { TravelImportsService } from './travel-imports.service';
import { TravelExportsService } from './travel-exports.service';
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
import {
  PhotoDtoSchema,
  RecentPhotoDtoSchema,
  UpdatePhotoBody,
  UploadPhotoBody,
} from './travel-photo.dto';
import { ImportBatchDtoSchema } from './travel-transfer.dto';
import {
  CreateExpenseBody,
  ExpenseDtoSchema,
  UpdateExpenseBody,
} from './travel-expense.dto';
import {
  SetExchangeRateBody,
  TripExchangeRateDtoSchema,
  TripExchangeRatesDtoSchema,
} from './travel-exchange-rate.dto';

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
    @Inject(TravelPhotosService) private readonly photos: TravelPhotosService,
    @Inject(TravelExpensesService) private readonly expenses: TravelExpensesService,
    @Inject(TravelExchangeRatesService) private readonly exchangeRates: TravelExchangeRatesService,
    @Inject(TravelImportsService) private readonly imports: TravelImportsService,
    @Inject(TravelExportsService) private readonly exports: TravelExportsService,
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

  // ----------------------------------------------------------------- expenses

  @Post('trips/:id/expenses')
  @ApiOperation({ summary: 'Create a trip expense' })
  @ApiCreatedResponse({ type: ExpenseDtoSchema })
  createExpense(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') tripId: string,
    @ValidatedBody(CreateExpenseBody) body: CreateExpenseBody,
  ): Promise<ExpenseDto> {
    return this.expenses.create(user.userId, tripId, body);
  }

  @Patch('expenses/:id')
  @ApiOperation({ summary: 'Update a trip expense' })
  @ApiOkResponse({ type: ExpenseDtoSchema })
  updateExpense(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') id: string,
    @ValidatedBody(UpdateExpenseBody) body: UpdateExpenseBody,
  ): Promise<ExpenseDto> {
    return this.expenses.update(user.userId, id, body);
  }

  @Delete('expenses/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a trip expense' })
  @ApiNoContentResponse({ description: 'Expense deleted' })
  async deleteExpense(@CurrentUser() user: AuthPrincipal, @Param('id') id: string): Promise<void> {
    await this.expenses.delete(user.userId, id);
  }

  // ------------------------------------------------------------ exchange rates

  @Get('trips/:id/exchange-rates')
  @ApiOperation({ summary: 'List rates used by a trip expenses and their sources' })
  @ApiOkResponse({ type: TripExchangeRatesDtoSchema })
  listExchangeRates(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') tripId: string,
  ) {
    return this.exchangeRates.list(user.userId, tripId);
  }

  @Put('trips/:id/exchange-rates/:currency')
  @ApiOperation({ summary: 'Set a manual exchange rate for a trip currency' })
  @ApiOkResponse({ type: TripExchangeRateDtoSchema })
  setExchangeRate(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') tripId: string,
    @Param('currency') currency: string,
    @ValidatedBody(SetExchangeRateBody) body: SetExchangeRateBody,
  ) {
    return this.exchangeRates.setManual(user.userId, tripId, currency, body);
  }

  @Delete('trips/:id/exchange-rates/:currency')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove a manual exchange rate override' })
  @ApiNoContentResponse()
  clearExchangeRate(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') tripId: string,
    @Param('currency') currency: string,
  ): Promise<void> {
    return this.exchangeRates.clearManual(user.userId, tripId, currency);
  }

  // ------------------------------------------------------------ imports/exports

  @Get('trips/:id/imports')
  @ApiOperation({ summary: 'List import batches for a trip' })
  @ApiOkResponse({ type: [ImportBatchDtoSchema] })
  listImports(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') tripId: string,
  ): Promise<ImportBatchDto[]> {
    return this.imports.list(user.userId, tripId);
  }

  @Post('trips/:id/imports')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload a PDF/image/Markdown/text/JSON file and create a preview batch' })
  @ApiCreatedResponse({ type: ImportBatchDtoSchema })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 30 * 1024 * 1024, files: 1 },
    }),
  )
  createImport(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') tripId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<ImportBatchDto> {
    if (!file) throw new BadRequestException('file is required');
    return this.imports.create(user.userId, tripId, {
      buffer: file.buffer,
      originalName: file.originalname,
      size: file.size,
      mimeType: file.mimetype,
    });
  }

  @Post('imports/:id/confirm')
  @HttpCode(200)
  @ApiOperation({ summary: 'Confirm and apply an import preview' })
  @ApiOkResponse({ type: ImportBatchDtoSchema })
  confirmImport(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') id: string,
  ): Promise<ImportBatchDto> {
    return this.imports.confirm(user.userId, id);
  }

  @Post('imports/:id/undo')
  @HttpCode(200)
  @ApiOperation({ summary: 'Undo entries created by an imported batch' })
  @ApiOkResponse({ type: ImportBatchDtoSchema })
  undoImport(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') id: string,
  ): Promise<ImportBatchDto> {
    return this.imports.undo(user.userId, id);
  }

  @Get('trips/:id/export')
  @ApiOperation({ summary: 'Export a trip as JSON backup, itinerary table or memory book' })
  async exportTrip(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') tripId: string,
    @Res() res: Response,
    @Query('format') format?: string,
    @Query('includePhotos') includePhotos?: string,
    @Query('hideConfirmations') hideConfirmations?: string,
    @Query('hidePrices') hidePrices?: string,
    @Query('includeExpenses') includeExpenses?: string,
    @Query('language') language?: string,
  ): Promise<void> {
    const result = await this.exports.export(user.userId, tripId, {
      format: (format?.toUpperCase() ?? 'JSON') as
        | 'JSON'
        | 'ITINERARY'
        | 'MEMORY'
        | 'PDF'
        | 'PNG',
      includePhotos: includePhotos !== 'false',
      hideConfirmations: hideConfirmations === 'true',
      hidePrices: hidePrices === 'true',
      includeExpenses: includeExpenses !== 'false',
      language,
    });
    res.setHeader('Content-Type', result.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(result.fileName)}`,
    );
    res.send(result.body);
  }

  // ------------------------------------------------------------------- photos

  @Post('trips/:id/photos')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload a trip photo (multipart: file + id; idempotent)' })
  @ApiCreatedResponse({ type: PhotoDtoSchema })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    }),
  )
  uploadPhoto(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') tripId: string,
    @ValidatedBody(UploadPhotoBody) body: UploadPhotoBody,
    @UploadedFile() file: Express.Multer.File | undefined,
  ): Promise<PhotoDto> {
    if (!file) throw new BadRequestException('file is required');
    return this.photos.upload(user.userId, tripId, body.id, body.uploadBatchId ?? null, {
      buffer: file.buffer,
      originalName: file.originalname,
      size: file.size,
    });
  }

  @Get('photos/recent')
  @ApiOperation({ summary: 'List recent visible photos across the current user trips' })
  @ApiOkResponse({ type: [RecentPhotoDtoSchema] })
  listRecentPhotos(
    @CurrentUser() user: AuthPrincipal,
    @Query('limit') limit?: string,
  ): Promise<RecentPhotoDto[]> {
    return this.photos.listRecent(user.userId, Number(limit) || 8);
  }

  @Get('photos/:id/file')
  @ApiOperation({ summary: 'Download a trip photo through the authenticated API' })
  async photoFile(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') id: string,
    @Res() res: Response,
  ): Promise<void> {
    const file = await this.photos.file(user.userId, id);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Length', String(file.size));
    res.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    );
    (file.stream as unknown as Readable).pipe(res);
  }

  @Patch('photos/:id')
  @ApiOperation({ summary: 'Update photo metadata' })
  @ApiOkResponse({ type: PhotoDtoSchema })
  updatePhoto(
    @CurrentUser() user: AuthPrincipal,
    @Param('id') id: string,
    @ValidatedBody(UpdatePhotoBody) body: UpdatePhotoBody,
  ): Promise<PhotoDto> {
    return this.photos.update(user.userId, id, body);
  }

  @Delete('photos/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a trip photo and its object' })
  @ApiNoContentResponse({ description: 'Photo deleted' })
  async deletePhoto(@CurrentUser() user: AuthPrincipal, @Param('id') id: string): Promise<void> {
    await this.photos.delete(user.userId, id);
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
