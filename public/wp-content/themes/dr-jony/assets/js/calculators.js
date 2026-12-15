(function () {
	'use strict';

	var DAY = 86400000;

	function parseDate(value) {
		if (!value) return null;
		var date = new Date(value + 'T12:00:00');
		return Number.isNaN(date.getTime()) ? null : date;
	}

	function addDays(date, days) {
		return new Date(date.getTime() + DAY * days);
	}

	function daysBetween(later, earlier) {
		return Math.floor((later.getTime() - earlier.getTime()) / DAY);
	}

	function formatLong(date) {
		return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }).format(date);
	}

	function formatShort(date) {
		return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
	}

	function metric(label, value, emphasis) {
		return '<div class="calc-metric' + (emphasis ? ' calc-metric--emphasis' : '') + '"><span>' + label + '</span><strong>' + value + '</strong></div>';
	}

	function timeline(items) {
		return '<div class="calc-result-list">' + items.map(function (item) {
			return '<article><div><h3>' + item.label + '</h3><p>' + item.note + '</p></div><time datetime="' + item.date.toISOString().slice(0, 10) + '">' + formatShort(item.date) + '</time></article>';
		}).join('') + '</div>';
	}

	function formValue(form, name) {
		var field = form.elements.namedItem(name);
		return field ? field.value : '';
	}

	function dueDateResult(form) {
		var lmp = parseDate(formValue(form, 'lmpDate'));
		var cycleLength = Number(formValue(form, 'cycleLength') || 28);
		if (!lmp) throw new Error('Informe uma data válida para a última menstruação.');
		if (cycleLength < 21 || cycleLength > 40) throw new Error('Use um ciclo médio entre 21 e 40 dias.');

		var dueDate = addDays(lmp, 280 + (cycleLength - 28));
		var elapsed = Math.max(daysBetween(new Date(), lmp), 0);
		var conception = addDays(lmp, cycleLength - 14);
		var milestones = [
			{ label: '12 semanas', date: addDays(lmp, 84), note: 'Período que costuma concentrar avaliação inicial importante do primeiro trimestre.' },
			{ label: '20 semanas', date: addDays(lmp, 140), note: 'Faixa em que o morfológico do segundo trimestre costuma ganhar destaque.' },
			{ label: '28 semanas', date: addDays(lmp, 196), note: 'Marco em que o acompanhamento do terceiro trimestre costuma ficar mais próximo.' },
			{ label: '37 semanas', date: addDays(lmp, 259), note: 'Entrada no termo inicial da gestação.' },
			{ label: 'Data provável do parto', date: dueDate, note: 'Estimativa usada para organizar o acompanhamento, não uma data exata de nascimento.' }
		];

		return '<div class="calc-metrics calc-metrics--three">' +
			metric('Data provável do parto', formatLong(dueDate), true) +
			metric('Idade gestacional hoje', Math.floor(elapsed / 7) + ' semanas e ' + (elapsed % 7) + ' dias') +
			metric('Concepção estimada', formatShort(conception)) +
			'</div>' + timeline(milestones);
	}

	function prenatalResult(form) {
		var referenceType = formValue(form, 'referenceType') || 'lmp';
		var reference = parseDate(formValue(form, 'referenceDate'));
		if (!reference) throw new Error('Informe uma data de referência válida.');

		var lmp = referenceType === 'lmp' ? reference : addDays(reference, -280);
		var dueDate = referenceType === 'dueDate' ? reference : addDays(reference, 280);
		var elapsed = Math.max(daysBetween(new Date(), lmp), 0);
		var items = [
			{ label: 'Consulta inicial do pré-natal', date: addDays(lmp, 42), note: 'Idealmente o quanto antes após o teste positivo ou confirmação clínica.' },
			{ label: 'NIPT', date: addDays(lmp, 70), note: 'Pode ser discutido a partir de 10 semanas, conforme indicação clínica.' },
			{ label: 'Morfológico de 1º trimestre', date: addDays(lmp, 84), note: 'Janela aproximada entre 11 e 13 semanas e 6 dias.' },
			{ label: 'Morfológico de 2º trimestre', date: addDays(lmp, 154), note: 'Referência aproximada da metade da janela de 20 a 24 semanas.' },
			{ label: 'Rastreamento para diabetes gestacional', date: addDays(lmp, 175), note: 'Costuma ser lembrado entre 24 e 28 semanas, conforme risco clínico.' },
			{ label: 'Doppler / vigilância fetal', date: addDays(lmp, 210), note: 'Pode entrar antes ou depois conforme hipertensão, crescimento fetal e outras intercorrências.' },
			{ label: 'Revisão final e planejamento do parto', date: addDays(lmp, 252), note: 'Na reta final, consultas e estratégia de vigilância costumam ficar mais próximas.' }
		];

		return '<div class="calc-metrics calc-metrics--three">' +
			metric('Data provável do parto', formatLong(dueDate), true) +
			metric('Idade gestacional hoje', Math.floor(elapsed / 7) + ' semanas e ' + (elapsed % 7) + ' dias') +
			metric('Linha do tempo', items.length + ' marcos') +
			'</div>' + timeline(items);
	}

	function fertileResult(form) {
		var lmp = parseDate(formValue(form, 'lmpDate'));
		var cycleLength = Number(formValue(form, 'cycleLength') || 28);
		if (!lmp) throw new Error('Informe uma data válida para a última menstruação.');
		if (cycleLength < 21 || cycleLength > 40) throw new Error('Use um ciclo médio entre 21 e 40 dias.');
		var ovulation = addDays(lmp, cycleLength - 14);
		return '<div class="calc-metrics calc-metrics--four">' +
			metric('Ovulação estimada', formatLong(ovulation), true) +
			metric('Início da janela fértil', formatShort(addDays(ovulation, -5))) +
			metric('Fim da janela fértil', formatShort(addDays(ovulation, 1))) +
			metric('Próxima menstruação', formatShort(addDays(lmp, cycleLength))) +
			'</div>';
	}

	function weightResult(form) {
		var pre = Number(formValue(form, 'prePregnancyWeight') || 0);
		var height = Number(formValue(form, 'height') || 0);
		var current = Number(formValue(form, 'currentWeight') || 0);
		var week = Number(formValue(form, 'gestationalWeek') || 0);
		if (pre <= 0 || current <= 0 || height <= 0) throw new Error('Preencha peso e altura com valores válidos.');
		if (week < 1 || week > 42) throw new Error('Informe uma semana gestacional entre 1 e 42.');

		var meters = height / 100;
		var bmi = pre / (meters * meters);
		var category = 'Peso adequado';
		var total = [11.5, 16];
		var weekly = [0.35, 0.5];
		if (bmi < 18.5) { category = 'Baixo peso'; total = [12.5, 18]; weekly = [0.44, 0.58]; }
		else if (bmi >= 25 && bmi < 30) { category = 'Sobrepeso'; total = [7, 11.5]; weekly = [0.23, 0.33]; }
		else if (bmi >= 30) { category = 'Obesidade'; total = [5, 9]; weekly = [0.17, 0.27]; }

		var weeksAfterFirstTrimester = Math.max(week - 13, 0);
		var expected = [0.5 + weekly[0] * weeksAfterFirstTrimester, 2 + weekly[1] * weeksAfterFirstTrimester];
		var gain = current - pre;
		var status = gain < expected[0] ? 'abaixo' : (gain > expected[1] ? 'acima' : 'adequado');

		return '<div class="calc-metrics calc-metrics--four">' +
			metric('IMC pré-gestacional', bmi.toFixed(1), true) + metric('Faixa IMC', category) +
			metric('Ganho atual', gain.toFixed(1) + ' kg') + metric('Leitura atual', status) + '</div>' +
			'<div class="calc-metrics calc-metrics--two calc-secondary-metrics">' +
			metric('Faixa total de referência', total[0].toFixed(1) + ' a ' + total[1].toFixed(1) + ' kg') +
			metric('Faixa esperada até esta semana', expected[0].toFixed(1) + ' a ' + expected[1].toFixed(1) + ' kg') + '</div>';
	}

	function preeclampsiaResult(form) {
		var high = form.querySelectorAll('input[name="highRiskFactors[]"]:checked').length;
		var moderate = form.querySelectorAll('input[name="moderateRiskFactors[]"]:checked').length;
		var category;
		var summary;
		if (high >= 1) {
			category = 'maior vigilância';
			summary = 'Você marcou pelo menos um fator de maior peso clínico. Isso não diagnostica pré-eclâmpsia, mas pode justificar conversa precoce sobre vigilância e prevenção.';
		} else if (moderate >= 2) {
			category = 'atenção intermediária';
			summary = 'A combinação de fatores moderados sugere que vale discutir o risco com o obstetra para individualizar o pré-natal.';
		} else {
			category = 'baixo rastreio inicial';
			summary = 'O rastreio inicial não destacou um conjunto forte de fatores, mas isso não substitui acompanhamento de pressão, sintomas e exames durante a gestação.';
		}
		return '<div class="calc-metrics calc-metrics--three">' + metric('Fatores de maior peso', String(high), true) + metric('Fatores moderados', String(moderate)) + metric('Leitura do rastreio', category) + '</div><div class="calc-result-summary">' + summary + '</div>';
	}

	var resultBuilders = {
		'due-date': dueDateResult,
		'prenatal-schedule': prenatalResult,
		'fertile-window': fertileResult,
		'weight-gain': weightResult,
		'preeclampsia-risk': preeclampsiaResult
	};

	document.querySelectorAll('[data-calculator-form]').forEach(function (form) {
		var shell = form.closest('[data-calculator]');
		var type = shell ? shell.getAttribute('data-calculator') : '';
		var results = shell.querySelector('[data-calculator-results]');
		var error = shell.querySelector('[data-calculator-error]');
		form.addEventListener('submit', function (event) {
			event.preventDefault();
			error.hidden = true;
			error.textContent = '';
			try {
				results.innerHTML = resultBuilders[type](form);
				results.hidden = false;
			} catch (exception) {
				results.hidden = true;
				results.innerHTML = '';
				error.textContent = exception instanceof Error ? exception.message : 'Não foi possível calcular com os dados informados.';
				error.hidden = false;
			}
		});
		form.addEventListener('reset', function () {
			error.hidden = true;
			error.textContent = '';
			results.hidden = true;
			results.innerHTML = '';
		});
	});

	document.querySelectorAll('[data-calculator="contraction-timer"]').forEach(function (shell) {
		var toggle = shell.querySelector('[data-timer-toggle]');
		var clear = shell.querySelector('[data-timer-clear]');
		var running = shell.querySelector('[data-timer-running]');
		var list = shell.querySelector('[data-timer-list]');
		var summary = shell.querySelector('[data-timer-summary]');
		var records = [];
		var startedAt = null;

		function render() {
			var durations = records.map(function (record) { return (record.endedAt - record.startedAt) / 1000; });
			var intervals = records.slice(1).map(function (record, index) { return (record.startedAt - records[index].startedAt) / 60000; });
			var averageDuration = durations.length ? durations.reduce(function (total, value) { return total + value; }, 0) / durations.length : 0;
			var averageInterval = intervals.length ? intervals.reduce(function (total, value) { return total + value; }, 0) / intervals.length : null;
			var latestInterval = intervals.length ? intervals[intervals.length - 1] : null;
			var pattern = records.length === 0 ? 'Registre algumas contrações para analisar duração média e intervalos.' : 'Ainda há poucos registros para entender o padrão das contrações.';
			if (records.length >= 3 && averageInterval !== null) {
				pattern = averageInterval <= 5 ? 'As contrações registradas estão frequentes. Se o padrão persistir ou houver sinais de alerta, vale falar com a equipe ou procurar avaliação.' : (averageInterval <= 10 ? 'O padrão já mostra contrações mais organizadas. Observe se estão ficando mais regulares, intensas e próximas.' : 'As contrações ainda parecem espaçadas. Continue observando o padrão e considere outros sintomas além do intervalo.');
			}
			shell.querySelector('[data-timer-count]').textContent = String(records.length);
			shell.querySelector('[data-timer-duration]').textContent = Math.round(averageDuration) + ' s';
			shell.querySelector('[data-timer-average]').textContent = averageInterval === null ? 'Aguardando' : averageInterval.toFixed(1) + ' min';
			shell.querySelector('[data-timer-latest]').textContent = latestInterval === null ? 'Aguardando' : latestInterval.toFixed(1) + ' min';
			summary.textContent = pattern;
			list.innerHTML = records.slice().reverse().map(function (record, index) {
				var number = records.length - index;
				var seconds = Math.round((record.endedAt - record.startedAt) / 1000);
				return '<article><div><strong>Contração ' + number + '</strong><span>' + seconds + ' segundos</span></div><p>Início: ' + new Date(record.startedAt).toLocaleTimeString('pt-BR') + ' • Fim: ' + new Date(record.endedAt).toLocaleTimeString('pt-BR') + '</p></article>';
			}).join('');
		}

		toggle.addEventListener('click', function () {
			if (startedAt === null) {
				startedAt = Date.now();
				toggle.textContent = 'Encerrar contração';
				toggle.setAttribute('aria-pressed', 'true');
				running.hidden = false;
			} else {
				records.push({ startedAt: startedAt, endedAt: Date.now() });
				startedAt = null;
				toggle.textContent = 'Iniciar contração';
				toggle.setAttribute('aria-pressed', 'false');
				running.hidden = true;
				render();
			}
		});
		clear.addEventListener('click', function () {
			records = [];
			render();
		});
		render();
	});

	document.querySelectorAll('.calc-faq-item button').forEach(function (button) {
		button.addEventListener('click', function () {
			var wasOpen = button.getAttribute('aria-expanded') === 'true';
			document.querySelectorAll('.calc-faq-item button').forEach(function (other) {
				other.setAttribute('aria-expanded', 'false');
				var answer = document.getElementById(other.getAttribute('aria-controls'));
				if (answer) answer.hidden = true;
			});
			if (!wasOpen) {
				button.setAttribute('aria-expanded', 'true');
				var answer = document.getElementById(button.getAttribute('aria-controls'));
				if (answer) answer.hidden = false;
			}
		});
	});
}());
