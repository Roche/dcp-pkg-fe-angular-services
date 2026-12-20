/**
 * Convert PascalCase Objects attributes to camelCase.
 * Can work with Arrays, Objects and nested structures of any level of nesting
 *
 * @example
 * const pascalCaseObject = {PascalCaseAttribute: true};
 * const camelCaseObject = new CamelCaseAdapter(pascalCaseObject).convert();
 * console.log(camelCaseObject); // {pascalCaseAttribute: true}
 */
export class CamelCaseAdapter {
  private readonly originalValue: any;
  private camelCaseValue: any;
  constructor(value: any) {
    this.originalValue = value;
  }

  convert() {
    this.convertToCamelCase();
    return this.camelCaseValue;
  }

  private convertToCamelCase() {
    this.camelCaseValue = this.convertBase(this.originalValue);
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
      result[this.uncapitalizeFirstLetter(key)] = this.convertBase(value[key]);
    });
    return result;
  }

  private uncapitalizeFirstLetter(string: string) {
    return string.charAt(0).toLowerCase() + string.slice(1);
  }
}
