-- Soru görselinden filigran silme yalnızca ücretli paketlerde açıktır; yönetim panelinden değiştirilebilir.
update public.plans set limits = limits || jsonb_build_object('filigran_sil', code in ('ogretmen', 'ogretmen_pro'));
update public.plans set features = array_append(features, 'Sorulardan filigran silme') where code = 'ogretmen';
