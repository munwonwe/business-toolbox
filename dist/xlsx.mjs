// The workbook uses uncompressed ZIP entries and inline strings without external dependencies.
const utf8 = new TextEncoder()
const escape = value => String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]))
const sheetNs='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const officeRel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const packageRel='http://schemas.openxmlformats.org/package/2006/relationships'
const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const crcTable=Uint32Array.from({length:256},(_,i)=>{
  let crc=i
  for(let bit=0;bit<8;bit++) crc=(crc>>>1)^((crc&1)?0xedb88320:0)
  return crc
})
function crc32(bytes) {
  let crc=0xffffffff
  for(const byte of bytes) crc=(crc>>>8)^crcTable[(crc^byte)&255]
  return (crc^0xffffffff)>>>0
}
function header(length) {
  const bytes=new Uint8Array(length)
  const view=new DataView(bytes.buffer)
  return {bytes,u16:(offset,value)=>view.setUint16(offset,value,true),u32:(offset,value)=>view.setUint32(offset,value,true)}
}
function pack(files) {
  const local=[], directory=[]
  let pointer=0, directorySize=0
  for(const [path,data] of files) {
    const name=utf8.encode(path), value=utf8.encode(data)
    const crc=crc32(value)
    const entry=header(30)
    entry.u32(0,0x04034b50)
    entry.u16(4,20)
    entry.u16(12,33)
    entry.u32(14,crc)
    entry.u32(18,value.length)
    entry.u32(22,value.length)
    entry.u16(26,name.length)
    local.push(entry.bytes,name,value)
    const indexed=header(46)
    indexed.u32(0,0x02014b50)
    indexed.u16(4,20)
    indexed.u16(6,20)
    indexed.u16(14,33)
    indexed.u32(16,crc)
    indexed.u32(20,value.length)
    indexed.u32(24,value.length)
    indexed.u16(28,name.length)
    indexed.u32(42,pointer)
    directory.push(indexed.bytes,name)
    pointer += 30+name.length+value.length
    directorySize += 46+name.length
  }
  const end=header(22)
  end.u32(0,0x06054b50)
  end.u16(8,files.length)
  end.u16(10,files.length)
  end.u32(12,directorySize)
  end.u32(16,pointer)
  return new Blob([...local,...directory,end.bytes])
}
function column(index) {
  let letters=''
  for(let value=index+1;value>0;value=Math.floor((value-1)/26)) letters=String.fromCharCode(65+(value-1)%26)+letters
  return letters
}
export function xlsx(rows) {
  const xmlRows=rows.map((row,r)=>{
    const cells=row.map((value,c)=>{
      if(value==null) return ''
      const address=column(c)+(r+1)
      return typeof value==='number'
        ? `<c r="${address}"><v>${value}</v></c>`
        : `<c r="${address}" t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>`
    }).join('')
    return `<row r="${r+1}">${cells}</row>`
  }).join('')
  return pack([
    ['[Content_Types].xml',`${xml}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`],
    ['_rels/.rels',`${xml}<Relationships xmlns="${packageRel}"><Relationship Id="rId1" Type="${officeRel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml',`${xml}<workbook xmlns="${sheetNs}" xmlns:r="${officeRel}"><sheets><sheet name="월별 경영 실적" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels',`${xml}<Relationships xmlns="${packageRel}"><Relationship Id="rId1" Type="${officeRel}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
    ['xl/worksheets/sheet1.xml',`${xml}<worksheet xmlns="${sheetNs}"><cols><col min="1" max="12" width="17" customWidth="1"/><col min="13" max="13" width="22" customWidth="1"/></cols><sheetData>${xmlRows}</sheetData></worksheet>`],
  ])
}
