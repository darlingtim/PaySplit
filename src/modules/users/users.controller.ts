import { Body, Controller, Get, Param, Patch, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpdateNotificationPreferencesDto, UpdateProfileDto } from './dto/users.dto';
import { UsersService } from './users.service';

interface AuthenticatedRequest extends Request {
  user: { userId: string; email: string; role: 'USER' | 'ADMIN' };
}

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get authenticated user profile and onboarding status' })
  getMe(@Req() req: AuthenticatedRequest) {
    return this.usersService.getMe(req.user.userId);
  }

  @Patch('me/profile')
  @ApiOperation({ summary: 'Set or update country and phone number' })
  updateProfile(@Req() req: AuthenticatedRequest, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(req.user.userId, dto, req.ip);
  }

  @Get('me/notifications')
  @ApiOperation({ summary: 'List in-app notifications' })
  getNotifications(@Req() req: AuthenticatedRequest) {
    return this.usersService.getNotifications(req.user.userId);
  }

  @Patch('me/notifications/:id/read')
  @ApiOperation({ summary: 'Mark an in-app notification as read' })
  markNotificationRead(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.usersService.markNotificationRead(req.user.userId, id);
  }

  @Get('me/notifications/preferences')
  @ApiOperation({ summary: 'View notification preferences' })
  getNotificationPreferences(@Req() req: AuthenticatedRequest) {
    return this.usersService.getNotificationPreferences(req.user.userId);
  }

  @Patch('me/notifications/preferences')
  @ApiOperation({ summary: 'Update optional notification preferences' })
  updateNotificationPreferences(
    @Req() req: AuthenticatedRequest,
    @Body() dto: UpdateNotificationPreferencesDto,
  ) {
    return this.usersService.updateNotificationPreferences(req.user.userId, dto);
  }

  @Get('me/export')
  @ApiOperation({ summary: 'Export user data (privacy hygiene)' })
  exportUserData(@Req() req: AuthenticatedRequest) {
    return this.usersService.exportUserData(req.user.userId);
  }
}