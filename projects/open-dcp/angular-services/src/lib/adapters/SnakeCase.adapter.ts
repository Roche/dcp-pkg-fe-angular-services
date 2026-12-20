/**
 * Convert PascalCase Objects attributes to snake_case.
 * Can work with Arrays, Objects and nested structures of any level of nesting.
 *
 * @example
 * const pascalCaseObject = { PascalCaseAttribute: true, NestedObject: { AnotherKey: 'value' } };
 * const snakeCaseObject = new SnakeCaseAdapter(pascalCaseObject).convert();
 * console.log(snakeCaseObject); // { pascal_case_attribute: true, nested_object: { another_key: 'value' } }
 */
export class SnakeCaseAdapter {
  private readonly originalValue: any;
  private snakeCaseValue: any;

  constructor(value: any) {
    this.originalValue = value;
  }

  convert() {
    this.convertToSnakeCase();
    return this.snakeCaseValue;
  }

  private convertToSnakeCase() {
    this.snakeCaseValue = this.convertBase(this.originalValue);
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
      result[this.convertPascalToSnake(key)] = this.convertBase(value[key]);
    });
    return result;
  }

  private convertPascalToSnake(stringVal: string): string {
    return stringVal
      .replace(/(?<!^)(?=[A-Z])/g, '_')
      .toLowerCase();
  }
}
