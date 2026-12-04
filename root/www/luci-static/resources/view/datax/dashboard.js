'use strict';
'require view';
'require fs';
'require ui';
'require poll';
'require uci';

var callDataX = function(op) {
	return fs.exec_direct('/usr/libexec/datax', [ op ]).then(function(stdout) {
		try { return JSON.parse(stdout); }
		catch (e) { throw new Error('Invalid DataX response for ' + op); }
	});
};

var bytes = function(value) {
	var n = Number(value || 0);
	if (!isFinite(n) || n < 0)
		return '—';
	var units = [ 'B', 'KiB', 'MiB', 'GiB', 'TiB' ];
	var i = 0;
	while (n >= 1024 && i < units.length - 1) {
		n /= 1024;
		i++;
	}
	return n.toFixed(i === 0 ? 0 : 2) + ' ' + units[i];
};

var rate = function(value) {
	var n = Number(value || 0);
	if (!isFinite(n) || n < 0)
		return '—';
	return bytes(n) + '/s';
};

var card = function(label, value, hint) {
	return E('div', { 'class': 'datax-card' }, [
		E('div', { 'class': 'datax-label' }, label),
		E('div', { 'class': 'datax-value' }, value),
		E('div', { 'class': 'datax-hint' }, hint || '')
	]);
};

var getMonthTotals = function(vn) {
	var interfaces = vn.interfaces || [];
	var traffic = interfaces.length ? interfaces[0].traffic || {} : {};
	var months = traffic.month || [];
	if (!months.length)
		return { rx: 0, tx: 0, label: _('No monthly data') };
	var m = months[months.length - 1];
	return {
		rx: Number(m.rx || 0),
		tx: Number(m.tx || 0),
		label: m.date && m.date.year ? m.date.year + '-' + String(m.date.month).padStart(2, '0') : _('Current month')
	};
};

return view.extend({
	load: function() {
		return Promise.all([
			uci.load('datax'),
			callDataX('vnstat'),
			callDataX('devices'),
			callDataX('speed'),
			callDataX('interface')
		]);
	},

	render: function(data) {
		var self = this;
		var vn = data[1] || {};
		var dev = data[2] || {};
		var speed = data[3] || {};
		var iface = data[4] || {};
		var cfg = uci.get('datax', 'main') || {};
		var totals = getMonthTotals(vn);
		var previous = {
			rx: Number(speed.rx_bytes || 0),
			tx: Number(speed.tx_bytes || 0),
			at: Date.now()
		};
		var refresh = Math.max(2, Math.min(30, Number(cfg.refresh_interval || 3)));

		var grid = E('div', { 'class': 'datax-grid' }, this.renderCards(totals, null, speed));
		var root = E('div', { 'class': 'datax' }, [
			E('div', { 'class': 'datax-header' }, [
				E('div', {}, [
					E('h2', {}, _('DataX Usage Monitor')),
					E('p', {}, _('WAN usage and LAN device accounting'))
				]),
				E('span', { 'class': 'datax-interface' }, _('WAN device: ') + (iface.interface || cfg.wan_interface || 'unknown'))
			]),
			grid,
			E('div', { 'class': 'datax-panel' }, [
				E('h3', {}, _('LAN Devices')),
				E('p', { 'class': 'datax-note' }, _('LAN device totals come from nlbwmon. Modem-side and zero-MAC records are excluded. These totals are separate from vnStat WAN accounting.')),
				this.renderDevices(dev)
			]),
			E('div', { 'class': 'datax-note' }, _('Live speed is calculated from interface counter differences between refreshes.'))
		]);

		poll.add(function() {
			return Promise.all([ callDataX('vnstat'), callDataX('devices'), callDataX('speed') ]).then(function(updated) {
				var nextTotals = getMonthTotals(updated[0] || {});
				var current = updated[2] || {};
				var now = Date.now();
				var seconds = Math.max(0.001, (now - previous.at) / 1000);
				var rxNow = Number(current.rx_bytes || 0);
				var txNow = Number(current.tx_bytes || 0);
				var rxRate = rxNow >= previous.rx ? (rxNow - previous.rx) / seconds : 0;
				var txRate = txNow >= previous.tx ? (txNow - previous.tx) / seconds : 0;
				previous = { rx: rxNow, tx: txNow, at: now };
				grid.replaceChildren.apply(grid, self.renderCards(nextTotals, { rx: rxRate, tx: txRate }, current));
				var panel = root.querySelector('.datax-panel');
				if (panel) {
					var oldTable = panel.querySelector('.datax-devices');
					var newTable = self.renderDevices(updated[1] || {});
					if (oldTable)
						oldTable.replaceWith(newTable);
				}
			}).catch(function(err) {
				console.error('DataX refresh failed:', err);
			});
		}, refresh);

		return root;
	},

	renderCards: function(totals, speeds, counters) {
		return [
			card(_('Monthly Download'), bytes(totals.rx), totals.label),
			card(_('Monthly Upload'), bytes(totals.tx), totals.label),
			card(_('Monthly Total'), bytes(totals.rx + totals.tx), _('vnStat WAN accounting')),
			card(_('Live Download'), speeds ? rate(speeds.rx) : '—', _('Average over refresh interval')),
			card(_('Live Upload'), speeds ? rate(speeds.tx) : '—', _('Average over refresh interval')),
			card(_('WAN RX Counter'), bytes(counters.rx_bytes || 0), _('Cumulative interface counter')),
			card(_('WAN TX Counter'), bytes(counters.tx_bytes || 0), _('Cumulative interface counter'))
		];
	},

	renderDevices: function(data) {
		var cols = data.columns || [];
		var rows = data.data || [];
		var idx = {};
		cols.forEach(function(c, i) { idx[c] = i; });
		var table = E('table', { 'class': 'table datax-devices' }, [
			E('tr', {}, [
				E('th', {}, _('MAC Address')),
				E('th', {}, _('IP Address')),
				E('th', {}, _('Download')),
				E('th', {}, _('Upload'))
			])
		]);
		var lanRows = rows.filter(function(row) {
			var mac = String(row[idx.mac] || '').toLowerCase();
			var ip = String(row[idx.ip] || '');
			return mac !== '' && mac !== '00:00:00:00:00:00' &&
				/^192\\.168\\.1\\.\\d{1,3}$/.test(ip);
		});
		lanRows.forEach(function(row) {
			table.appendChild(E('tr', {}, [
				E('td', {}, String(row[idx.mac] || '—')),
				E('td', {}, String(row[idx.ip] || '—')),
				E('td', {}, bytes(row[idx.rx_bytes])),
				E('td', {}, bytes(row[idx.tx_bytes]))
			]));
		});
		if (!lanRows.length)
			table.appendChild(E('tr', {}, E('td', { 'colspan': '4' }, _('No LAN device records available'))));
		return table;
	}
});
