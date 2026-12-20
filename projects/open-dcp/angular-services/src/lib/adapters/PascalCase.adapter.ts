/**
 * Convert camelCase or snake_case Objects attributes to PascalCase.
 * Can work with Arrays, Objects and nested structures of any level of nesting
 *
 * @example camelCase
 * const camelCaseObject = {camelCaseAttribute: true};
 * const pascalCaseObject = new PascalCaseAdapter(camelCaseObject).convert();
 * console.log(pascalCaseObject); // {CamelCaseAttribute: true}
 *
 * @example snake_case
 * const snake_case_object = {snake_case_attribute: true};
 * const pascalCaseObject = new PascalCaseAdapter(snake_case_object, 'snake_case').convert();
 * console.log(pascalCaseObject); // {SnakeCaseAttribute: true}
 */

export type stingType = 'camelCase' | 'snake_case';

export class PascalCaseAdapter {
  private readonly originalValue: any;
  private readonly originalValueType: stingType;
  private pascalCaseValue: any;
  constructor(value: any, valueType: stingType = 'camelCase') {
    this.originalValue = value;
    this.originalValueType = valueType;
  }

  convert() {
    this.convertToPascalCase();
    return this.pascalCaseValue;
  }

  private convertToPascalCase() {
    this.pascalCaseValue = this.convertBase(this.originalValue);
  }

  private convertBase(value: any): any {
    if (!value || typeof value !== 'object') {
      return value;
    }

    if (Array.isArray(value)) {
      return this.convertArray(value);
    }
    return this.convertObject(value);
  }

  private convertArray(value: any[]): any[] {
    const result = [];
    for (const el of value) {
      result.push(this.convertBase(el));
    }
    return result;
  }

  private convertObject(value: any): any {
    const result: any = {};
    Object.keys(value).forEach(key => {
      switch (this.originalValueType) {
        case 'camelCase':
          result[this.capitalizeFirstLetter(key)] = this.convertBase(value[key]);
          break;
        case 'snake_case':
          result[this.convertSnakeToPascal(key)] = this.convertBase(value[key]);
          break;
        default:
          result[this.capitalizeFirstLetter(key)] = this.convertBase(value[key]);
          break;
      }

    });
    return result;
  }

  private capitalizeFirstLetter(stringVal: string) {
    return stringVal.charAt(0).toUpperCase() + stringVal.slice(1);
  }

  private convertSnakeToPascal(stringVal: string): string {
    // Handles potential camelCase keys mixed in by splitting on underscores
    // and capitalizing each resulting word.
    return stringVal
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join('');
  }
}
