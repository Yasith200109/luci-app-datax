'use strict';
'require view';
'require fs';
'require ui';
'require poll';
'require uci';

var callDataX = function(op) {
	return fs.exec_direct('/usr/libexec/datax', [ op ], 'json').then(function(data) {
		return data;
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

var card = function(label, value, hint) {
	var el = E('div', { 'class': 'datax-card' }, [
		E('div', { 'class': 'datax-label' }, label),
		E('div', { 'class': 'datax-value' }, value),
		E('div', { 'class': 'datax-hint' }, hint || '')
	]);
	return el;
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
		var rx = 0, tx = 0, month = 'Current month';
		var interfaces = vn.interfaces || [];
		var traffic = interfaces.length ? interfaces[0].traffic || {} : {};
		var months = traffic.month || [];
		if (months.length) {
			var m = months[months.length - 1];
			rx = m.rx || 0;
			tx = m.tx || 0;
			month = (m.date && m.date.year ? m.date.year + '-' + String(m.date.month).padStart(2, '0') : month);
		}

		var root = E('div', { 'class': 'datax' }, [
			E('div', { 'class': 'datax-header' }, [
				E('div', {}, [
					E('h2', {}, _('DataX Usage Monitor')),
					E('p', {}, _('WAN usage and LAN device accounting'))
				]),
				E('span', { 'class': 'datax-interface' }, _('WAN: ') + (iface.interface || cfg.wan_interface || 'unknown'))
			]),
			E('div', { 'class': 'datax-grid' }, [
				card(_('Monthly Download'), bytes(rx), month),
				card(_('Monthly Upload'), bytes(tx), month),
				card(_('Monthly Total'), bytes(rx + tx), _('vnStat WAN accounting')),
				card(_('WAN RX Counter'), bytes(speed.rx_bytes || 0), _('Raw interface counter')),
				card(_('WAN TX Counter'), bytes(speed.tx_bytes || 0), _('Raw interface counter'))
			]),
			E('div', { 'class': 'datax-panel' }, [
				E('h3', {}, _('LAN Devices')),
				E('p', { 'class': 'datax-note' }, _('Device totals are supplied by nlbwmon and are shown separately from vnStat WAN totals.')),
				this.renderDevices(dev)
			]),
			E('div', { 'class': 'datax-note datax-warning' }, _('Early development build. Live speed sampling, quota controls and historical charts are not implemented yet.'))
		]);

		poll.add(function() {
			return Promise.all([ callDataX('vnstat'), callDataX('devices'), callDataX('speed') ]).then(function(updated) {
				var fresh = updated[0] || {};
				var intfs = fresh.interfaces || [];
				var tr = intfs.length ? intfs[0].traffic || {} : {};
				var ms = tr.month || [];
				var r = 0, t = 0;
				if (ms.length) {
					r = ms[ms.length - 1].rx || 0;
					t = ms[ms.length - 1].tx || 0;
				}
				var grid = root.querySelector('.datax-grid');
				if (grid) {
					grid.replaceChildren(
						card(_('Monthly Download'), bytes(r), month),
						card(_('Monthly Upload'), bytes(t), month),
						card(_('Monthly Total'), bytes(r + t), _('vnStat WAN accounting')),
						card(_('Live Download'), bytes(updated[2].rx_bytes || 0), _('Raw interface counter')),
						card(_('Live Upload'), bytes(updated[2].tx_bytes || 0), _('Raw interface counter'))
					);
				}
				var panel = root.querySelector('.datax-panel');
				if (panel) {
					var old = panel.querySelector('.datax-devices');
					var freshTable = self.renderDevices(updated[1] || {});
					if (old)
						old.replaceWith(freshTable);
				}
			}).catch(function(err) {
				console.error('DataX refresh failed:', err);
			});
		}, 10);

		return root;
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
		rows.forEach(function(row) {
			table.appendChild(E('tr', {}, [
				E('td', {}, String(row[idx.mac] || '—')),
				E('td', {}, String(row[idx.ip] || '—')),
				E('td', {}, bytes(row[idx.rx_bytes])),
				E('td', {}, bytes(row[idx.tx_bytes]))
			]));
		});
		if (!rows.length)
			table.appendChild(E('tr', {}, E('td', { 'colspan': '4' }, _('No device records available'))));
		return table;
	}
});
