import { unzipSync, strFromU8 } from 'fflate';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { values, symbol } from './contracts';
import { BadRequestException } from '@nestjs/common';
const list = (a: any): any[] => (a == null ? [] : Array.isArray(a) ? a : [a]);
export function workbook(
  file: Buffer,
  sheet?: string,
  symbolHeader = 'symbol',
  valueHeader = 'value',
) {
  try {
    if (!file?.length || file.length > 1024 * 1024) throw Error();
    let budget = 4 * 1024 * 1024;
    const zip = unzipSync(file, {
      filter: (f) => {
        if (
          !/^xl\/(workbook\.xml|_rels\/workbook.xml.rels|sharedStrings.xml|worksheets\/sheet\d+.xml)$/.test(
            f.name,
          )
        )
          return false;
        if ((budget -= f.originalSize) < 0 || f.originalSize === 0) throw Error();
        return true;
      },
    });
    function xml(path: string) {
      const s = strFromU8(zip['xl/' + path]);
      if (/<!DOCTYPE|<!ENTITY/i.test(s) || XMLValidator.validate(s) !== true) throw Error();
      return new XMLParser({
        ignoreAttributes: false,
        parseTagValue: false,
        processEntities: false,
      }).parse(s);
    }
    const sheets = list(xml('workbook.xml').workbook.sheets.sheet);
    const selected = sheet ? sheets.find((x) => x['@_name'] === sheet) : sheets[0];
    const rel = list(xml('_rels/workbook.xml.rels').Relationships.Relationship).find(
      (x) => x['@_Id'] === selected['@_r:id'],
    );
    const path = rel['@_Target'].replace(/^\/xl\//, '');
    if (!/^worksheets\/sheet\d+\.xml$/.test(path)) throw Error();
    const strings = zip['xl/sharedStrings.xml']
      ? list(xml('sharedStrings.xml').sst.si).map((x) => x.t)
      : [];
    const rows = list(xml(path).worksheet.sheetData.row);
    let key = '',
      val = '';
    const result: Record<string, string> = {};
    for (const row of rows) {
      const cells = new Map<string, string>();
      for (const c of list(row.c)) {
        if (c.f !== undefined) throw Error();
        const col = c['@_r'].match(/^[A-Z]+/)[0];
        if (cells.has(col)) throw Error();
        cells.set(col, String(c['@_t'] === 's' ? strings[c.v] : (c.is?.t ?? c.v ?? '')).trim());
      }
      if (!key) {
        const find = (name: string) =>
          [...cells].find(([, v]) => v.toLowerCase() === name.toLowerCase())?.[0];
        const a = find(symbolHeader),
          b = find(valueHeader);
        if (a && b && a !== b) {
          key = a;
          val = b;
        }
        continue;
      }
      if (!cells.size) continue;
      const s = symbol.parse(cells.get(key)?.toUpperCase());
      if (s in result) throw new BadRequestException('Duplicate element ' + s);
      result[s] = cells.get(val) ?? '';
    }
    if (!key) throw new BadRequestException('Missing symbol/value headers');
    return values.parse(result);
  } catch (e) {
    if (e instanceof BadRequestException) throw e;
    throw new BadRequestException('Invalid XLSX, sheet, element or percentage');
  }
}
