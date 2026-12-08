import { Body, Controller, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser, LoginRequestDto, UpdatePreferencesDto } from '@world-alert/shared';
import { AuthenticatedRequest, CurrentUser, StrictAuthGuard } from './auth.guard';
import { AuthService } from './auth.service';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('demo-accounts')
  @ApiOperation({ summary: 'List pre-seeded demo accounts for the lightweight reviewer login screen' })
  listDemoAccounts() {
    return this.authService.listDemoAccounts();
  }

  @Post('login')
  @ApiOperation({ summary: 'Sign in with demo account credentials and receive a session token' })
  login(@Body() dto: LoginRequestDto) {
    return this.authService.login(dto?.email, dto?.password);
  }

  @UseGuards(StrictAuthGuard)
  @Get('me')
  @ApiOperation({ summary: 'Return the currently authenticated user profile' })
  me(@CurrentUser() user: AuthUser) {
    return user;
  }

  @UseGuards(StrictAuthGuard)
  @Patch('preferences')
  @ApiOperation({ summary: 'Persist per-user UI preferences (such as light/dark theme)' })
  updatePreferences(@CurrentUser() user: AuthUser, @Body() dto: UpdatePreferencesDto) {
    return this.authService.updateTheme(user.id, dto?.theme);
  }

  @UseGuards(StrictAuthGuard)
  @Post('logout')
  @ApiOperation({ summary: 'Revoke the active demo session token' })
  logout(@Req() req: AuthenticatedRequest) {
    return this.authService.logout(req.authToken ?? '');
  }
}
