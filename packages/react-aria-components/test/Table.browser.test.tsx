/*
 * Copyright 2026 Adobe. All rights reserved.
 * This file is licensed to you under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License. You may obtain a copy
 * of the License at http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software distributed under
 * the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
 * OF ANY KIND, either express or implied. See the License for the specific language
 * governing permissions and limitations under the License.
 */

import {Cell, Column, Row, Table, TableBody, TableHeader, TableLoadMoreItem} from '../src/Table';
import {Collection} from 'react-aria/Collection';
import {describe, expect, it, vi} from 'vitest';
import React, {useState} from 'react';
import {render} from 'vitest-browser-react';
import {TableLayout} from '../src/TableLayout';
import {Virtualizer} from '../src/Virtualizer';

let columns = Array.from({length: 12}, (_, i) => ({id: `c${i}`, name: `Column ${i}`}));
let rows = Array.from({length: 50}, (_, i) => ({id: i}));

function WideTable({onLoadMore, style}: {onLoadMore: () => void; style?: React.CSSProperties}) {
  return (
    <Table aria-label="Wide table" style={style}>
      <TableHeader columns={columns}>
        {column => (
          <Column id={column.id} isRowHeader={column.id === 'c0'} width={200}>
            {column.name}
          </Column>
        )}
      </TableHeader>
      <TableBody>
        <Collection items={rows}>
          {row => (
            <Row id={row.id} columns={columns}>
              {column => <Cell>{`${column.name}, row ${row.id + 1}`}</Cell>}
            </Row>
          )}
        </Collection>
        <TableLoadMoreItem onLoadMore={onLoadMore} />
      </TableBody>
    </Table>
  );
}

async function scrollRightThenDown(scroller: HTMLElement, onLoadMore: () => void) {
  scroller.scrollLeft = scroller.scrollWidth;
  // Make sure the table is scrolled by more than one container width.
  expect(scroller.scrollLeft).toBeGreaterThan(2 * scroller.clientWidth);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  expect(onLoadMore).not.toHaveBeenCalled();

  scroller.scrollTop = scroller.scrollHeight;
  await vi.waitFor(() => expect(onLoadMore).toHaveBeenCalled(), {timeout: 2000});
}

describe('Table load more', () => {
  it('fires onLoadMore when a virtualized table is scrolled to the bottom after scrolling far to the right', async () => {
    let onLoadMore = vi.fn();
    let {container} = await render(
      <Virtualizer layout={TableLayout} layoutOptions={{rowHeight: 32, headingHeight: 32}}>
        <WideTable onLoadMore={onLoadMore} style={{width: 400, height: 300, overflow: 'auto'}} />
      </Virtualizer>
    );

    await scrollRightThenDown(container.querySelector('[role=grid]') as HTMLElement, onLoadMore);
  });

  it('fires onLoadMore when a non-virtualized table is scrolled to the bottom after scrolling far to the right', async () => {
    let onLoadMore = vi.fn();
    let {container} = await render(
      <div data-testid="scroller" style={{width: 400, height: 300, overflow: 'auto'}}>
        <WideTable onLoadMore={onLoadMore} style={{width: 2400, tableLayout: 'fixed'}} />
      </div>
    );

    await scrollRightThenDown(
      container.querySelector('[data-testid=scroller]') as HTMLElement,
      onLoadMore
    );
  });
});

// Changes height on its own, like an auto-growing text area, without the collection changing.
function GrowingNote() {
  let [isTall, setTall] = useState(false);
  return (
    <button
      data-testid="note"
      onClick={() => setTall(tall => !tall)}
      style={{display: 'block', height: isTall ? 120 : 20, padding: 0, border: 0}}>
      {isTall ? 'Long note' : 'Note'}
    </button>
  );
}

function GrowingCellTable() {
  let rows = Array.from({length: 20}, (_, i) => ({id: i, name: `Item ${i}`}));
  return (
    <Virtualizer
      layout={TableLayout}
      layoutOptions={{estimatedRowHeight: 32}}
      shouldObserveItemSize>
      <Table aria-label="Growing cell" style={{height: 500, width: 600, overflow: 'auto'}}>
        <TableHeader>
          <Column isRowHeader>Name</Column>
          <Column>Notes</Column>
        </TableHeader>
        <TableBody items={rows}>
          {row => (
            <Row>
              <Cell>{row.name}</Cell>
              <Cell>{row.id === 0 ? <GrowingNote /> : 'Note'}</Cell>
            </Row>
          )}
        </TableBody>
      </Table>
    </Virtualizer>
  );
}

it('grows and shrinks a row with the content of its cells', async () => {
  let {container} = await render(<GrowingCellTable />);
  let firstRowHeight = () =>
    (container.querySelector('[role=row][aria-rowindex="2"]')?.parentElement as HTMLElement | null)
      ?.style.height;
  let note = container.querySelector('[data-testid=note]') as HTMLElement;

  await expect.poll(firstRowHeight).toBe('20px');

  note.click();
  await expect.poll(firstRowHeight).toBe('120px');

  note.click();
  await expect.poll(firstRowHeight).toBe('20px');
});
