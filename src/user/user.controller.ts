import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { CurrentUserId } from 'src/common/decorators/current-user.decorator';
import { ChangePasswordDto, SurveyDto, UpdateProfileDto } from './dto/user.dto';
import { UserService } from './user.service';

@Controller()
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get('user')
  getProfile(@CurrentUserId() userId: number) {
    return this.userService.getProfile(userId);
  }

  @Put('user')
  updateProfile(
    @CurrentUserId() userId: number,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.userService.updateProfile(userId, dto);
  }

  @Put('user/password')
  changePassword(
    @CurrentUserId() userId: number,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.userService.changePassword(userId, dto);
  }

  @Post('users/:id/follow')
  @HttpCode(HttpStatus.OK)
  follow(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) targetId: number,
  ) {
    return this.userService.followUser(userId, targetId);
  }

  @Delete('users/:id/follow')
  @HttpCode(HttpStatus.OK)
  unfollow(
    @CurrentUserId() userId: number,
    @Param('id', ParseIntPipe) targetId: number,
  ) {
    return this.userService.unfollowUser(userId, targetId);
  }

  @Get('users/:id/following')
  getFollowing(@Param('id', ParseIntPipe) targetId: number) {
    return this.userService.getFollowing(targetId);
  }

  @Get('survey')
  getSurvey(@CurrentUserId() userId: number) {
    return this.userService.getSurvey(userId);
  }

  @Post('survey')
  @HttpCode(HttpStatus.OK)
  submitSurvey(@CurrentUserId() userId: number, @Body() dto: SurveyDto) {
    return this.userService.submitSurvey(userId, dto);
  }
}
