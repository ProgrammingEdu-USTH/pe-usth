import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
} from 'class-validator';

export function RequireAtLeastOne(
  fields: string[],
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'requireAtLeastOne',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [fields],
      validator: {
        validate(_value: unknown, args: ValidationArguments) {
          const [names] = args.constraints as [string[]];
          const target = args.object as Record<string, unknown>;
          return names.some(
            (n) => typeof target[n] === 'string' && target[n].trim().length > 0,
          );
        },
        defaultMessage() {
          return 'Vui lòng nhập email hoặc số điện thoại';
        },
      },
    });
  };
}
